from fastapi import FastAPI, APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
import math

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ============ Models ============

# User Models
class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: str  # admin, operator, viewer
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    name: str
    password: str
    role: str = "viewer"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: User

# Victim Models
class Location(BaseModel):
    lat: float
    lng: float

class Victim(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    location: Location
    priority: str  # critical, high, medium, low
    requirements: List[str]  # food, medical, rescue, shelter
    status: str  # pending, in-progress, rescued
    assignedDrone: Optional[str] = None
    assignedRescueTeam: Optional[str] = None
    assignedResourceType: Optional[str] = None  # 'drone' or 'rescue-team'
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class VictimCreate(BaseModel):
    name: str
    location: Location
    priority: str
    requirements: List[str]

class VictimUpdate(BaseModel):
    status: Optional[str] = None
    assignedDrone: Optional[str] = None
    assignedRescueTeam: Optional[str] = None
    assignedResourceType: Optional[str] = None  # 'drone' or 'rescue-team'

# Drone Models
class Drone(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    location: Location
    battery: int  # 0-100
    altitude: int  # meters
    speed: int  # m/s
    status: str  # idle, busy, returning, low-battery, charging
    assignedVictim: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DroneCreate(BaseModel):
    name: str
    location: Location
    battery: int = 100
    altitude: int = 0
    speed: int = 0

class DroneUpdate(BaseModel):
    location: Optional[Location] = None
    battery: Optional[int] = None
    altitude: Optional[int] = None
    speed: Optional[int] = None
    status: Optional[str] = None
    assignedVictim: Optional[str] = None

# Rescue Team Models
class RescueTeam(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    location: Location
    members: int  # number of team members
    vehicle_type: str  # ambulance, fire-truck, rescue-van, boat
    capabilities: List[str]  # medical, fire, search-rescue, water-rescue
    status: str  # available, busy, returning
    assignedVictim: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class RescueTeamCreate(BaseModel):
    name: str
    location: Location
    members: int
    vehicle_type: str
    capabilities: List[str]

class RescueTeamUpdate(BaseModel):
    location: Optional[Location] = None
    members: Optional[int] = None
    status: Optional[str] = None
    assignedVictim: Optional[str] = None

# Incident Models
class Incident(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    type: str  # earthquake, fire, flood, etc
    severity: str  # high, medium, low
    location: Location
    status: str  # detected, verified, rescue-deployed, completed
    description: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class IncidentCreate(BaseModel):
    type: str
    severity: str
    location: Location
    description: str

class IncidentUpdate(BaseModel):
    status: Optional[str] = None

# Assignment Models
class AssignDrone(BaseModel):
    victimId: str

class AssignRescueTeam(BaseModel):
    victimId: str

class AssignNearest(BaseModel):
    victimId: str
    resource_type: Optional[str] = None  # 'drone', 'rescue-team', or None for auto

# ============ Helper Functions ============

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=7)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication")

def calculate_distance(loc1: Location, loc2: Location) -> float:
    """Calculate distance between two coordinates in km using Haversine formula"""
    R = 6371  # Earth radius in km
    lat1, lon1 = math.radians(loc1.lat), math.radians(loc1.lng)
    lat2, lon2 = math.radians(loc2.lat), math.radians(loc2.lng)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    a = math.sin(dlat/2)**2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon/2)**2
    c = 2 * math.asin(math.sqrt(a))
    return R * c

# ============ Routes ============

@api_router.get("/")
async def root():
    return {"message": "DARS - Disaster Management System API"}

# Auth Routes
@api_router.post("/auth/register", response_model=User)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    hashed_password = get_password_hash(user_data.password)
    user_dict = user_data.model_dump()
    user_dict.pop('password')
    user_obj = User(**user_dict)
    
    doc = user_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    doc['password'] = hashed_password
    
    await db.users.insert_one(doc)
    return user_obj

@api_router.post("/auth/login", response_model=Token)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not verify_password(credentials.password, user['password']):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    # Convert ISO string to datetime
    if isinstance(user['created_at'], str):
        user['created_at'] = datetime.fromisoformat(user['created_at'])
    
    user_obj = User(**{k: v for k, v in user.items() if k != 'password'})
    access_token = create_access_token(data={"sub": user_obj.id})
    
    return Token(access_token=access_token, token_type="bearer", user=user_obj)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# Victims Routes
@api_router.get("/victims", response_model=List[Victim])
async def get_victims(current_user: User = Depends(get_current_user)):
    victims = await db.victims.find({}, {"_id": 0}).to_list(1000)
    for victim in victims:
        if isinstance(victim.get('created_at'), str):
            victim['created_at'] = datetime.fromisoformat(victim['created_at'])
    return victims

@api_router.post("/victims", response_model=Victim)
async def create_victim(victim_data: VictimCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["admin", "operator"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    victim_dict = victim_data.model_dump()
    victim_obj = Victim(**victim_dict, status="pending")
    
    doc = victim_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.victims.insert_one(doc)
    return victim_obj

@api_router.patch("/victims/{victim_id}", response_model=Victim)
async def update_victim(victim_id: str, update_data: VictimUpdate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["admin", "operator"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    victim = await db.victims.find_one({"id": victim_id}, {"_id": 0})
    if not victim:
        raise HTTPException(status_code=404, detail="Victim not found")
    
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    if update_dict:
        await db.victims.update_one({"id": victim_id}, {"$set": update_dict})
    
    updated_victim = await db.victims.find_one({"id": victim_id}, {"_id": 0})
    if isinstance(updated_victim.get('created_at'), str):
        updated_victim['created_at'] = datetime.fromisoformat(updated_victim['created_at'])
    return Victim(**updated_victim)

# Drones Routes
@api_router.get("/drones", response_model=List[Drone])
async def get_drones(current_user: User = Depends(get_current_user)):
    drones = await db.drones.find({}, {"_id": 0}).to_list(1000)
    for drone in drones:
        if isinstance(drone.get('created_at'), str):
            drone['created_at'] = datetime.fromisoformat(drone['created_at'])
    return drones

@api_router.post("/drones", response_model=Drone)
async def create_drone(drone_data: DroneCreate, current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Not authorized")
    
    drone_dict = drone_data.model_dump()
    drone_obj = Drone(**drone_dict, status="idle")
    
    doc = drone_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.drones.insert_one(doc)
    return drone_obj

@api_router.patch("/drones/{drone_id}", response_model=Drone)
async def update_drone(drone_id: str, update_data: DroneUpdate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["admin", "operator"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    drone = await db.drones.find_one({"id": drone_id}, {"_id": 0})
    if not drone:
        raise HTTPException(status_code=404, detail="Drone not found")
    
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    if update_dict:
        await db.drones.update_one({"id": drone_id}, {"$set": update_dict})
    
    updated_drone = await db.drones.find_one({"id": drone_id}, {"_id": 0})
    if isinstance(updated_drone.get('created_at'), str):
        updated_drone['created_at'] = datetime.fromisoformat(updated_drone['created_at'])
    return Drone(**updated_drone)

# Incidents Routes
@api_router.get("/incidents", response_model=List[Incident])
async def get_incidents(current_user: User = Depends(get_current_user)):
    incidents = await db.incidents.find({}, {"_id": 0}).to_list(1000)
    for incident in incidents:
        if isinstance(incident.get('created_at'), str):
            incident['created_at'] = datetime.fromisoformat(incident['created_at'])
    return incidents

@api_router.post("/incidents", response_model=Incident)
async def create_incident(incident_data: IncidentCreate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["admin", "operator"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    incident_dict = incident_data.model_dump()
    incident_obj = Incident(**incident_dict, status="detected")
    
    doc = incident_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    
    await db.incidents.insert_one(doc)
    return incident_obj

@api_router.patch("/incidents/{incident_id}", response_model=Incident)
async def update_incident(incident_id: str, update_data: IncidentUpdate, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["admin", "operator"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    if update_dict:
        await db.incidents.update_one({"id": incident_id}, {"$set": update_dict})
    
    updated_incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if isinstance(updated_incident.get('created_at'), str):
        updated_incident['created_at'] = datetime.fromisoformat(updated_incident['created_at'])
    return Incident(**updated_incident)

# Auto-assign drone to victim
@api_router.post("/assign-drone")
async def assign_drone(assignment: AssignDrone, current_user: User = Depends(get_current_user)):
    if current_user.role not in ["admin", "operator"]:
        raise HTTPException(status_code=403, detail="Not authorized")
    
    # Get victim
    victim = await db.victims.find_one({"id": assignment.victimId}, {"_id": 0})
    if not victim:
        raise HTTPException(status_code=404, detail="Victim not found")
    
    victim_obj = Victim(**victim)
    
    # Find available drones with battery > 30%
    drones = await db.drones.find({"status": "idle", "battery": {"$gt": 30}}, {"_id": 0}).to_list(1000)
    
    if not drones:
        raise HTTPException(status_code=404, detail="No available drones")
    
    # Find nearest drone
    nearest_drone = None
    min_distance = float('inf')
    
    for drone_data in drones:
        drone_obj = Drone(**drone_data)
        distance = calculate_distance(victim_obj.location, drone_obj.location)
        if distance < min_distance:
            min_distance = distance
            nearest_drone = drone_obj
    
    if not nearest_drone:
        raise HTTPException(status_code=404, detail="No suitable drone found")
    
    # Assign drone to victim
    await db.victims.update_one(
        {"id": assignment.victimId},
        {"$set": {"assignedDrone": nearest_drone.id, "status": "in-progress"}}
    )
    
    await db.drones.update_one(
        {"id": nearest_drone.id},
        {"$set": {"assignedVictim": assignment.victimId, "status": "busy"}}
    )
    
    return {
        "message": "Drone assigned successfully",
        "droneId": nearest_drone.id,
        "droneName": nearest_drone.name,
        "distance": round(min_distance, 2)
    }

# Seed data
@api_router.post("/seed")
async def seed_data():
    # Clear existing data
    await db.users.delete_many({})
    await db.victims.delete_many({})
    await db.drones.delete_many({})
    await db.incidents.delete_many({})
    
    # Create admin user
    admin_user = User(
        email="admin@dars.com",
        name="Admin User",
        role="admin"
    )
    admin_doc = admin_user.model_dump()
    admin_doc['created_at'] = admin_doc['created_at'].isoformat()
    admin_doc['password'] = get_password_hash("admin123")
    await db.users.insert_one(admin_doc)
    
    # Create operator user
    operator_user = User(
        email="operator@dars.com",
        name="Operator User",
        role="operator"
    )
    operator_doc = operator_user.model_dump()
    operator_doc['created_at'] = operator_doc['created_at'].isoformat()
    operator_doc['password'] = get_password_hash("operator123")
    await db.users.insert_one(operator_doc)
    
    # Create viewer user
    viewer_user = User(
        email="viewer@dars.com",
        name="Viewer User",
        role="viewer"
    )
    viewer_doc = viewer_user.model_dump()
    viewer_doc['created_at'] = viewer_doc['created_at'].isoformat()
    viewer_doc['password'] = get_password_hash("viewer123")
    await db.users.insert_one(viewer_doc)
    
    # Create sample victims
    victims_data = [
        {"name": "John Doe", "location": {"lat": 37.7749, "lng": -122.4194}, "priority": "critical", "requirements": ["medical", "rescue"]},
        {"name": "Jane Smith", "location": {"lat": 37.7849, "lng": -122.4094}, "priority": "high", "requirements": ["food", "water"]},
        {"name": "Bob Johnson", "location": {"lat": 37.7649, "lng": -122.4294}, "priority": "critical", "requirements": ["rescue", "shelter"]},
        {"name": "Alice Williams", "location": {"lat": 37.7949, "lng": -122.3994}, "priority": "medium", "requirements": ["food", "medical"]},
        {"name": "Charlie Brown", "location": {"lat": 37.7549, "lng": -122.4394}, "priority": "high", "requirements": ["water", "rescue"]},
        {"name": "Diana Prince", "location": {"lat": 37.8049, "lng": -122.3894}, "priority": "low", "requirements": ["food"]},
        {"name": "Ethan Hunt", "location": {"lat": 37.7449, "lng": -122.4494}, "priority": "critical", "requirements": ["medical", "rescue"]},
        {"name": "Fiona Green", "location": {"lat": 37.7749, "lng": -122.4594}, "priority": "medium", "requirements": ["shelter", "food"]},
        {"name": "George White", "location": {"lat": 37.7649, "lng": -122.3994}, "priority": "high", "requirements": ["water", "medical"]},
        {"name": "Hannah Black", "location": {"lat": 37.7849, "lng": -122.4494}, "priority": "low", "requirements": ["food"]},
        {"name": "Ivan Gray", "location": {"lat": 37.7549, "lng": -122.4094}, "priority": "medium", "requirements": ["water", "shelter"]},
        {"name": "Julia Red", "location": {"lat": 37.7949, "lng": -122.4294}, "priority": "critical", "requirements": ["medical", "rescue"]},
    ]
    
    for victim_data in victims_data:
        victim_obj = Victim(**victim_data, status="pending")
        doc = victim_obj.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.victims.insert_one(doc)
    
    # Create sample drones
    drones_data = [
        {"name": "Eagle-1", "location": {"lat": 37.7799, "lng": -122.4144}, "battery": 85, "altitude": 150, "speed": 20},
        {"name": "Hawk-2", "location": {"lat": 37.7699, "lng": -122.4244}, "battery": 92, "altitude": 120, "speed": 18},
        {"name": "Falcon-3", "location": {"lat": 37.7899, "lng": -122.4044}, "battery": 78, "altitude": 180, "speed": 22},
        {"name": "Phoenix-4", "location": {"lat": 37.7599, "lng": -122.4344}, "battery": 95, "altitude": 100, "speed": 15},
        {"name": "Raven-5", "location": {"lat": 37.7999, "lng": -122.3944}, "battery": 65, "altitude": 140, "speed": 19},
        {"name": "Condor-6", "location": {"lat": 37.7499, "lng": -122.4444}, "battery": 88, "altitude": 160, "speed": 21},
        {"name": "Osprey-7", "location": {"lat": 37.7799, "lng": -122.4544}, "battery": 25, "altitude": 0, "speed": 0},
        {"name": "Vulture-8", "location": {"lat": 37.7649, "lng": -122.3844}, "battery": 70, "altitude": 130, "speed": 17},
    ]
    
    for drone_data in drones_data:
        status = "idle" if drone_data["battery"] > 30 else "low-battery"
        drone_obj = Drone(**drone_data, status=status)
        doc = drone_obj.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.drones.insert_one(doc)
    
    # Create sample incidents
    incidents_data = [
        {"type": "Earthquake", "severity": "high", "location": {"lat": 37.7749, "lng": -122.4194}, "description": "5.8 magnitude earthquake detected in downtown area"},
        {"type": "Fire", "severity": "critical", "location": {"lat": 37.7849, "lng": -122.4094}, "description": "Building fire spreading rapidly"},
        {"type": "Flood", "severity": "medium", "location": {"lat": 37.7649, "lng": -122.4294}, "description": "Flash flood warning in effect"},
    ]
    
    for incident_data in incidents_data:
        incident_obj = Incident(**incident_data, status="detected")
        doc = incident_obj.model_dump()
        doc['created_at'] = doc['created_at'].isoformat()
        await db.incidents.insert_one(doc)
    
    return {"message": "Database seeded successfully"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
"""
Database Initializer & Seed Script.
Creates tables and seeds initial DWLR telemetry stations.
"""
from backend.app.core.database import Base, engine, SessionLocal
from backend.app.models.station import Station
from backend.app.models.reading import WaterReading
from backend.app.models.alert import AlertLog
from backend.app.models.user import User
from backend.app.core.security import hash_password


DEFAULT_USERS = [
    {
        "email": "admin@hydrosense.ai",
        "full_name": "Dr. Rajesh Sharma (Chief Hydrogeologist)",
        "password": "Admin@2026",
        "role": "ADMIN",
    },
    {
        "email": "officer@hydrosense.ai",
        "full_name": "Ananya Sen (Regional Field Officer)",
        "password": "Officer@2026",
        "role": "OPERATOR",
    },
    {
        "email": "viewer@hydrosense.ai",
        "full_name": "Public Environmental Auditor",
        "password": "Viewer@2026",
        "role": "VIEWER",
    },
]


SAMPLE_STATIONS = [
    {
        "id": "DWLR-KA-001",
        "name": "Bengaluru Rural - Devanahalli Station",
        "district": "Bengaluru Rural",
        "state": "Karnataka",
        "latitude": 13.2483,
        "longitude": 77.7126,
        "aquifer_type": "Hard Rock (Granite/Gneiss)",
        "total_depth_m": 180.0,
        "safe_threshold_mbgl": 12.0,
        "critical_threshold_mbgl": 25.0,
    },
    {
        "id": "DWLR-MH-002",
        "name": "Pune - Haveli Monitoring Well",
        "district": "Pune",
        "state": "Maharashtra",
        "latitude": 18.5204,
        "longitude": 73.8567,
        "aquifer_type": "Basalt (Deccan Traps)",
        "total_depth_m": 120.0,
        "safe_threshold_mbgl": 8.0,
        "critical_threshold_mbgl": 18.0,
    },
    {
        "id": "DWLR-RJ-003",
        "name": "Jaipur - Sanganer Deep Aquifer",
        "district": "Jaipur",
        "state": "Rajasthan",
        "latitude": 26.8167,
        "longitude": 75.7667,
        "aquifer_type": "Alluvial / Aeolian Sand",
        "total_depth_m": 220.0,
        "safe_threshold_mbgl": 20.0,
        "critical_threshold_mbgl": 40.0,
    },
    {
        "id": "DWLR-PB-004",
        "name": "Ludhiana - Central Plain Station",
        "district": "Ludhiana",
        "state": "Punjab",
        "latitude": 30.9010,
        "longitude": 75.8573,
        "aquifer_type": "Indo-Gangetic Alluvium",
        "total_depth_m": 160.0,
        "safe_threshold_mbgl": 10.0,
        "critical_threshold_mbgl": 22.0,
    },
    {
        "id": "DWLR-TN-005",
        "name": "Coimbatore - Thondamuthur Well",
        "district": "Coimbatore",
        "state": "Tamil Nadu",
        "latitude": 10.9950,
        "longitude": 76.8400,
        "aquifer_type": "Charnockite / Hard Rock",
        "total_depth_m": 140.0,
        "safe_threshold_mbgl": 7.0,
        "critical_threshold_mbgl": 16.0,
    },
    {
        "id": "DWLR-GJ-006",
        "name": "Ahmedabad - Sanand Alluvial Grid",
        "district": "Ahmedabad",
        "state": "Gujarat",
        "latitude": 22.9833,
        "longitude": 72.3833,
        "aquifer_type": "Alluvial (Sand & Clay)",
        "total_depth_m": 200.0,
        "safe_threshold_mbgl": 15.0,
        "critical_threshold_mbgl": 35.0,
    },
    {
        "id": "DWLR-UP-007",
        "name": "Varanasi - Gangetic Floodplain Well",
        "district": "Varanasi",
        "state": "Uttar Pradesh",
        "latitude": 25.3176,
        "longitude": 82.9739,
        "aquifer_type": "Indo-Gangetic Alluvium",
        "total_depth_m": 150.0,
        "safe_threshold_mbgl": 6.0,
        "critical_threshold_mbgl": 18.0,
    },
    {
        "id": "DWLR-WB-008",
        "name": "Kolkata - Hooghly Deltaic Station",
        "district": "Kolkata",
        "state": "West Bengal",
        "latitude": 22.5726,
        "longitude": 88.3639,
        "aquifer_type": "Deltaic Silt & Clay Alluvium",
        "total_depth_m": 110.0,
        "safe_threshold_mbgl": 4.0,
        "critical_threshold_mbgl": 12.0,
    },
    {
        "id": "DWLR-MP-009",
        "name": "Bhopal - Malwa Plateau Borewell",
        "district": "Bhopal",
        "state": "Madhya Pradesh",
        "latitude": 23.2599,
        "longitude": 77.4126,
        "aquifer_type": "Basalt (Deccan Traps)",
        "total_depth_m": 130.0,
        "safe_threshold_mbgl": 8.0,
        "critical_threshold_mbgl": 20.0,
    },
    {
        "id": "DWLR-AP-010",
        "name": "Visakhapatnam - Coastal Aquifer",
        "district": "Visakhapatnam",
        "state": "Andhra Pradesh",
        "latitude": 17.6868,
        "longitude": 83.2185,
        "aquifer_type": "Coastal Sandstone & Granulite",
        "total_depth_m": 125.0,
        "safe_threshold_mbgl": 5.0,
        "critical_threshold_mbgl": 15.0,
    },
    {
        "id": "DWLR-KL-011",
        "name": "Palakkad - Western Ghats Station",
        "district": "Palakkad",
        "state": "Kerala",
        "latitude": 10.7867,
        "longitude": 76.6548,
        "aquifer_type": "Laterite & Crystalline Gneiss",
        "total_depth_m": 90.0,
        "safe_threshold_mbgl": 3.5,
        "critical_threshold_mbgl": 10.0,
    },
    {
        "id": "DWLR-TG-012",
        "name": "Hyderabad - Musi Basin Crystalline Well",
        "district": "Hyderabad",
        "state": "Telangana",
        "latitude": 17.3850,
        "longitude": 78.4867,
        "aquifer_type": "Hard Rock (Granite/Gneiss)",
        "total_depth_m": 170.0,
        "safe_threshold_mbgl": 10.0,
        "critical_threshold_mbgl": 24.0,
    },
]


def init_database():
    """Create all tables in the database."""
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    print("Database tables created successfully.")

    db = SessionLocal()
    try:
        # Seed stations if not present
        existing_count = db.query(Station).count()
        if existing_count == 0:
            print("Seeding initial DWLR monitoring stations...")
            for st_data in SAMPLE_STATIONS:
                station = Station(**st_data)
                db.add(station)
            db.commit()
            print(f"Seeded {len(SAMPLE_STATIONS)} initial stations.")
        else:
            print(f"Database already contains {existing_count} stations. Skipping seed.")
        # Seed users if not present
        existing_users = db.query(User).count()
        if existing_users == 0:
            print("Seeding default authentication users...")
            for u in DEFAULT_USERS:
                user_obj = User(
                    email=u["email"],
                    full_name=u["full_name"],
                    hashed_password=hash_password(u["password"]),
                    role=u["role"],
                    is_active=True,
                )
                db.add(user_obj)
            db.commit()
            print(f"Seeded {len(DEFAULT_USERS)} default users.")
        else:
            print(f"Database already contains {existing_users} users. Skipping user seed.")
    finally:
        db.close()


if __name__ == "__main__":
    init_database()

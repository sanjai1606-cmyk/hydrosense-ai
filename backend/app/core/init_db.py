"""
Database Initializer & Seed Script.
Creates tables and seeds initial DWLR telemetry stations.
"""
from backend.app.core.database import Base, engine, SessionLocal
from backend.app.models.station import Station
from backend.app.models.reading import WaterReading
from backend.app.models.alert import AlertLog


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
    finally:
        db.close()


if __name__ == "__main__":
    init_database()

"""
Simulation API Router.
Endpoints for running hydrogeological scenario simulations
and fetching preset environmental modeling scenarios.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any

from backend.app.core.database import get_db
from backend.app.schemas.simulation import SimulationRequest, SimulationResponse
from backend.app.services.simulator import run_hydrogeological_simulation

router = APIRouter(prefix="/api/simulation", tags=["Hydrogeological Simulation"])


PRESET_SCENARIOS = [
    {
        "id": "severe_summer_drought",
        "name": "☀️ Severe Summer Drought + Agricultural Overdraft",
        "description": "Zero precipitation, 43°C heatwave, 18% humidity with intensive agricultural borewell pumping.",
        "params": {
            "precipitation_mm": 0.0,
            "temperature_c": 43.0,
            "relative_humidity_pct": 18.0,
            "evapotranspiration_mm_day": 9.2,
            "aquifer_type": "Hard Rock (Granite/Gneiss)",
            "specific_yield": 0.022,
            "pumping_draft_m3_day": 650.0,
            "pumping_category": "Intensive Agricultural (Paddy)",
            "artificial_recharge_mm_day": 0.0,
            "simulation_horizon_days": 14,
        },
    },
    {
        "id": "monsoon_recharge_deluge",
        "name": "🌧️ Active Monsoon Infiltration",
        "description": "Heavy monsoon rainfall (75 mm/day), 26°C, 85% humidity, low evapotranspiration and minimal draft.",
        "params": {
            "precipitation_mm": 75.0,
            "temperature_c": 26.0,
            "relative_humidity_pct": 85.0,
            "evapotranspiration_mm_day": 2.1,
            "aquifer_type": "Indo-Gangetic Alluvium",
            "specific_yield": 0.16,
            "pumping_draft_m3_day": 80.0,
            "pumping_category": "Low / Domestic",
            "artificial_recharge_mm_day": 5.0,
            "simulation_horizon_days": 14,
        },
    },
    {
        "id": "heatwave_high_et",
        "name": "🔥 Climate Change Heatwave (Extreme ET)",
        "description": "High temperature (46°C) and low humidity creating massive atmospheric evaporative demand.",
        "params": {
            "precipitation_mm": 2.0,
            "temperature_c": 46.0,
            "relative_humidity_pct": 15.0,
            "evapotranspiration_mm_day": 11.5,
            "aquifer_type": "Basalt (Deccan Traps)",
            "specific_yield": 0.035,
            "pumping_draft_m3_day": 400.0,
            "pumping_category": "Moderate Agriculture",
            "artificial_recharge_mm_day": 0.0,
            "simulation_horizon_days": 14,
        },
    },
    {
        "id": "mar_conservation_intervention",
        "name": "🛡️ Managed Aquifer Recharge (MAR) + Conservation",
        "description": "Artificial percolation ponds + rooftop injection shafts with strict demand-side pumping controls.",
        "params": {
            "precipitation_mm": 20.0,
            "temperature_c": 31.0,
            "relative_humidity_pct": 55.0,
            "evapotranspiration_mm_day": 4.5,
            "aquifer_type": "Alluvial (Sand & Clay)",
            "specific_yield": 0.14,
            "pumping_draft_m3_day": 120.0,
            "pumping_category": "Regulated Municipal",
            "artificial_recharge_mm_day": 15.0,
            "simulation_horizon_days": 14,
        },
    },
]


@router.get("/presets")
def list_simulation_presets():
    """Returns pre-configured climatic and anthropogenic simulation scenarios."""
    return PRESET_SCENARIOS


@router.post("/run", response_model=SimulationResponse)
def execute_simulation(
    req: SimulationRequest,
    db: Session = Depends(get_db)
):
    """
    Executes a hydrogeological scenario simulation considering:
    - Climatic (Precipitation, Temperature, Humidity, Evapotranspiration)
    - Geological (Aquifer Type, Specific Yield Sy, Well Depth)
    - Anthropogenic (Pumping draft rate, Pumping sector, Artificial recharge)
    And evaluates the resulting risk trajectory using the Random Forest classifier.
    """
    try:
        response = run_hydrogeological_simulation(req, db)
        return response
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Simulation failed: {str(e)}",
        )

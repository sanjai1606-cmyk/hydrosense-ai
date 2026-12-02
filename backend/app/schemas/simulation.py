"""
Pydantic Schemas for Hydrogeological Scenario Simulation.
Covers Climatic, Geological, and Anthropogenic predictors.
"""
from pydantic import BaseModel, Field
from typing import List, Dict, Optional, Any


class SimulationRequest(BaseModel):
    station_id: Optional[str] = Field("DWLR-KA-001", description="Target DWLR Station ID to simulate")
    
    # Climatic Predictors
    precipitation_mm: float = Field(0.0, ge=0.0, le=500.0, description="Daily rainfall in mm")
    temperature_c: float = Field(32.0, ge=-10.0, le=60.0, description="Ambient air temperature in Celsius")
    relative_humidity_pct: float = Field(45.0, ge=5.0, le=100.0, description="Relative humidity percentage")
    evapotranspiration_mm_day: Optional[float] = Field(None, ge=0.0, le=25.0, description="Potential evapotranspiration (auto-calculated if omitted)")
    
    # Geological Predictors
    aquifer_type: str = Field("Hard Rock (Granite/Gneiss)", description="Hydrogeological formation")
    specific_yield: float = Field(0.025, ge=0.005, le=0.35, description="Aquifer specific yield (Sy)")
    well_depth_m: float = Field(150.0, gt=10.0, le=400.0, description="Total depth of well in meters")
    
    # Anthropogenic & Pumping Predictors
    pumping_draft_m3_day: float = Field(250.0, ge=0.0, le=2500.0, description="Daily groundwater extraction volume in m³/day")
    pumping_category: str = Field("Moderate Agriculture", description="Extraction sector/category")
    artificial_recharge_mm_day: float = Field(0.0, ge=0.0, le=50.0, description="Managed Aquifer Recharge (MAR) rate in mm/day")
    
    # Simulation Horizon
    simulation_horizon_days: int = Field(14, ge=3, le=60, description="Forecast simulation horizon in days")


class DailyTrajectoryPoint(BaseModel):
    day: int
    date: str
    baseline_depth_mbgl: float
    simulated_depth_mbgl: float
    recharge_mm: float
    draft_mm: float
    et_mm: float
    safe_threshold_mbgl: float
    critical_threshold_mbgl: float


class PredictorSensitivity(BaseModel):
    name: str
    category: str  # Climatic, Anthropogenic, Geological
    impact_pct: float
    effect: str  # Recharge, Depletion, Attenuation
    value_display: str


class SimulationResponse(BaseModel):
    station_id: str
    station_name: str
    aquifer_type: str
    simulation_horizon_days: int
    
    # Depths & Deltas
    baseline_depth_mbgl: float
    projected_depth_mbgl: float
    net_drawdown_m: float  # positive = depleted, negative = recharged
    
    # Risk Shifts
    baseline_status: str
    simulated_status: str
    risk_transition_occurred: bool
    status_probabilities: Dict[str, float]
    
    # Climatic Summary
    calculated_et_mm_day: float
    net_water_balance_mm_day: float
    
    # Trajectory & Sensitivity
    daily_trajectory: List[DailyTrajectoryPoint]
    key_predictors: List[PredictorSensitivity]
    scientific_summary: str
    policy_recommendations: List[str]
    how_it_works_steps: List[Dict[str, str]] = Field(default_factory=list)
    metric_effects: List[Dict[str, str]] = Field(default_factory=list)

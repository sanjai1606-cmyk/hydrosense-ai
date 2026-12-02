"""
Hydrogeological & Machine Learning Scenario Simulator Service.
Models the interaction between Climatic, Geological, and Anthropogenic predictors
and evaluates the resulting aquifer risk using the trained Random Forest classifier.
"""
import math
from datetime import datetime, timedelta, timezone
from typing import Dict, Any, List

from backend.app.schemas.simulation import (
    SimulationRequest,
    SimulationResponse,
    DailyTrajectoryPoint,
    PredictorSensitivity,
)
from backend.app.models.station import Station
from backend.app.models.reading import WaterReading
from backend.app.api.telemetry import get_ml_engine


# Infiltration factor by geological aquifer formation
AQUIFER_INFILTRATION_FACTORS = {
    "Alluvial (Sand & Clay)": 0.22,
    "Indo-Gangetic Alluvium": 0.24,
    "Deltaic Silt & Clay Alluvium": 0.20,
    "Basalt (Deccan Traps)": 0.10,
    "Hard Rock (Granite/Gneiss)": 0.065,
    "Charnockite / Hard Rock": 0.060,
    "Coastal Sandstone & Granulite": 0.14,
    "Laterite & Crystalline Gneiss": 0.11,
}

# Standard specific yields by formation
DEFAULT_SPECIFIC_YIELDS = {
    "Alluvial (Sand & Clay)": 0.14,
    "Indo-Gangetic Alluvium": 0.16,
    "Deltaic Silt & Clay Alluvium": 0.12,
    "Basalt (Deccan Traps)": 0.035,
    "Hard Rock (Granite/Gneiss)": 0.022,
    "Charnockite / Hard Rock": 0.020,
    "Coastal Sandstone & Granulite": 0.08,
    "Laterite & Crystalline Gneiss": 0.04,
}


def calculate_evapotranspiration(temp_c: float, humidity_pct: float) -> float:
    """
    Computes potential evapotranspiration (PET in mm/day)
    using the Romanenko-Turc temperature and relative humidity relationship.
    """
    # Vapor pressure deficit approximation:
    # PET = 0.0018 * (25 + temp)^2 * (100 - humidity) / 100
    clamped_temp = max(5.0, min(50.0, temp_c))
    clamped_rh = max(10.0, min(100.0, humidity_pct))
    pet = 0.0018 * ((25.0 + clamped_temp) ** 2) * ((100.0 - clamped_rh) / 100.0)
    return round(float(max(0.8, min(14.0, pet))), 2)


def run_hydrogeological_simulation(req: SimulationRequest, db_session) -> SimulationResponse:
    """
    Executes the multi-predictor hydrogeological simulation:
    1. Climatic: Rain, Temperature, Humidity, Evapotranspiration
    2. Geological: Aquifer Type, Specific Yield (Sy), Total Well Depth
    3. Anthropogenic: Extraction rate (m³/day), Pumping Category, Artificial Recharge (MAR)
    4. AI Evaluation: Feeds simulated hydrogeological state into Random Forest Classifier
    """
    ml_engine = get_ml_engine()

    # 1. Fetch Station Details & Baseline Telemetry
    station = db_session.query(Station).filter(Station.id == req.station_id).first()
    if not station:
        # Fallback to first available station
        station = db_session.query(Station).first()

    latest_reading = (
        db_session.query(WaterReading)
        .filter(WaterReading.station_id == station.id)
        .order_by(WaterReading.timestamp.desc())
        .first()
    )

    baseline_depth = latest_reading.water_level_mbgl if latest_reading else 15.0
    baseline_status = latest_reading.status if latest_reading else "Semi-Critical"
    safe_thresh = station.safe_threshold_mbgl
    crit_thresh = station.critical_threshold_mbgl

    # 2. Derive / Validate Physical Parameters
    # Evapotranspiration
    if req.evapotranspiration_mm_day is not None and req.evapotranspiration_mm_day > 0:
        et_mm_day = req.evapotranspiration_mm_day
    else:
        et_mm_day = calculate_evapotranspiration(req.temperature_c, req.relative_humidity_pct)

    # Infiltration coefficient
    infil_factor = AQUIFER_INFILTRATION_FACTORS.get(
        req.aquifer_type,
        AQUIFER_INFILTRATION_FACTORS.get(station.aquifer_type, 0.10)
    )

    # Specific Yield (Sy)
    sy = req.specific_yield if req.specific_yield > 0 else DEFAULT_SPECIFIC_YIELDS.get(req.aquifer_type, 0.03)

    # Anthropogenic Pumping normalized to equivalent mm/day over a standard 10-hectare wellfield zone (100,000 m²)
    influence_area_m2 = 100000.0
    daily_draft_mm = (req.pumping_draft_m3_day / influence_area_m2) * 1000.0  # mm/day

    # Effective Daily Natural Recharge:
    # Rain * Infiltration - ET moisture reduction (approx 25% of ET reaches vadose zone)
    natural_recharge_mm = max(0.0, (req.precipitation_mm * infil_factor) - (et_mm_day * 0.25))
    total_recharge_mm = natural_recharge_mm + req.artificial_recharge_mm_day

    # Net Water Balance (mm/day): Recharge - Draft
    net_balance_mm = total_recharge_mm - daily_draft_mm

    # Water Table Displacement per day (meters):
    # Δh = -(Net Balance in meters) / Sy
    # Positive Δh means water level drops deeper below ground (drawdown / depletion)
    daily_displacement_m = -(net_balance_mm / 1000.0) / sy

    # 3. Simulate Daily Trajectory across Horizon
    trajectory: List[DailyTrajectoryPoint] = []
    current_sim_depth = baseline_depth
    current_base_depth = baseline_depth
    start_time = datetime.now(timezone.utc)

    cumulative_sim_shift = 0.0
    cumulative_base_shift = 0.0

    for day_idx in range(1, req.simulation_horizon_days + 1):
        # Non-linear hydrological response (Theis-type cone stabilization + seasonal wave)
        # In hydrology, drawdown rate decelerates slightly over time as boundary recharge responds
        time_factor = (1.35 * math.exp(-0.06 * day_idx) + 0.65)
        # Natural diurnal & barometric micro-oscillation (crest & trough waves)
        micro_wave = (
            0.045 * math.sin(2.0 * math.pi * (day_idx / 7.0))
            + 0.02 * math.cos(2.0 * math.pi * (day_idx / 3.5))
        )
        
        daily_delta = (daily_displacement_m * time_factor) + (micro_wave * 0.4)
        cumulative_sim_shift += daily_delta
        current_sim_depth = baseline_depth + cumulative_sim_shift
        current_sim_depth = max(0.5, min(req.well_depth_m, current_sim_depth))

        # Baseline expected depth with natural seasonal sinusoidal variation
        base_wave = 0.035 * math.sin(2.0 * math.pi * (day_idx / 7.0 + 0.5))
        cumulative_base_shift += 0.015
        current_base_depth = baseline_depth + cumulative_base_shift + base_wave
        current_base_depth = max(0.5, min(req.well_depth_m, current_base_depth))

        point_date = (start_time + timedelta(days=day_idx)).strftime("%b %d")

        trajectory.append(
            DailyTrajectoryPoint(
                day=day_idx,
                date=point_date,
                baseline_depth_mbgl=round(current_base_depth, 2),
                simulated_depth_mbgl=round(current_sim_depth, 2),
                recharge_mm=round(total_recharge_mm, 2),
                draft_mm=round(daily_draft_mm, 2),
                et_mm=round(et_mm_day, 2),
                safe_threshold_mbgl=safe_thresh,
                critical_threshold_mbgl=crit_thresh,
            )
        )

    projected_depth = round(current_sim_depth, 2)
    net_drawdown = round(projected_depth - baseline_depth, 2)

    # 4. Feed into Random Forest Aquifer Risk Classifier
    # Compute simulated rolling metrics
    sim_roll_7 = round(projected_depth + (daily_displacement_m * -3.5), 2)
    sim_roll_30 = round(projected_depth + (daily_displacement_m * -15), 2)
    sim_drawdown_1d = round(daily_displacement_m, 2)
    sim_drawdown_7d = round(daily_displacement_m * 7, 2)
    sim_rain_7 = round(req.precipitation_mm * 7, 1)
    current_month = datetime.now().month
    is_monsoon = 1 if current_month in [6, 7, 8, 9] else 0

    risk_result = ml_engine.classify_aquifer_health(
        water_level_mbgl=projected_depth,
        roll_mean_7=sim_roll_7,
        roll_mean_30=sim_roll_30,
        drawdown_rate_1d=sim_drawdown_1d,
        drawdown_rate_7d=sim_drawdown_7d,
        rain_sum_7=sim_rain_7,
        month=current_month,
        is_monsoon=is_monsoon,
    )

    simulated_status = risk_result["health_status"]
    status_probs = risk_result["class_probabilities"]
    risk_transition = (simulated_status != baseline_status)

    # 5. Calculate Key Predictors Sensitivity Breakdown
    total_flux = abs(req.precipitation_mm * infil_factor) + abs(et_mm_day * 0.25) + abs(daily_draft_mm) + (req.artificial_recharge_mm_day)
    if total_flux < 0.001:
        total_flux = 1.0

    precip_impact = round((abs(req.precipitation_mm * infil_factor) / total_flux) * 100.0, 1)
    et_impact = round((abs(et_mm_day * 0.25) / total_flux) * 100.0, 1)
    pumping_impact = round((abs(daily_draft_mm) / total_flux) * 100.0, 1)
    mar_impact = round((abs(req.artificial_recharge_mm_day) / total_flux) * 100.0, 1)

    key_predictors = [
        PredictorSensitivity(
            name="Precipitation Infiltration",
            category="Climatic",
            impact_pct=precip_impact,
            effect="Recharge (+)" if req.precipitation_mm > 0 else "Neutral",
            value_display=f"{req.precipitation_mm:.1f} mm/day (α={infil_factor})",
        ),
        PredictorSensitivity(
            name="Evapotranspiration (PET)",
            category="Climatic",
            impact_pct=et_impact,
            effect="Moisture Deficit (-)",
            value_display=f"{et_mm_day:.2f} mm/day ({req.temperature_c}°C, {req.relative_humidity_pct}% RH)",
        ),
        PredictorSensitivity(
            name="Anthropogenic Extraction",
            category="Anthropogenic",
            impact_pct=pumping_impact,
            effect="Depletion (-)",
            value_display=f"{req.pumping_draft_m3_day:.0f} m³/day ({req.pumping_category})",
        ),
        PredictorSensitivity(
            name="Geological Specific Yield",
            category="Geological",
            impact_pct=round(100.0 - (precip_impact + et_impact + pumping_impact), 1) if mar_impact == 0 else mar_impact,
            effect="Storage Buffer" if mar_impact == 0 else "Managed Recharge (+)",
            value_display=f"Sy = {sy:.3f} ({req.aquifer_type})",
        ),
    ]

    # 6. Generate Scientific Assessment & Policy Recommendations
    if net_drawdown > 1.5:
        sci_summary = (
            f"Under this scenario, anthropogenic pumping ({req.pumping_draft_m3_day} m³/day) "
            f"and high evapotranspiration ({et_mm_day} mm/day) exceed natural recharge, inducing "
            f"a cumulative drawdown of {net_drawdown:+.2f} meters. The aquifer transitions "
            f"to '{simulated_status}' status with {status_probs.get(simulated_status, 90.0):.1f}% model confidence."
        )
        recommendations = [
            "Enforce immediate night-time rationing on heavy agricultural tube-wells.",
            "Mandate construction of rooftop rainwater harvesting and injection percolation shafts.",
            "Promote drip-irrigation to reduce crop consumptive water demand by 35-40%.",
        ]
    elif net_drawdown < -0.5:
        sci_summary = (
            f"High precipitation ({req.precipitation_mm} mm) and managed interventions produce "
            f"a positive water balance (+{abs(net_balance_mm):.2f} mm/day). The water table rises by "
            f"{abs(net_drawdown):.2f} meters, stabilizing the aquifer in '{simulated_status}' health."
        )
        recommendations = [
            "Maintain artificial recharge structures to maximize infiltration before monsoon cessation.",
            "Monitor water quality for potential agricultural chemical leaching during high infiltration.",
            "Document recharge rates for local aquifer storage and recovery (ASR) planning.",
        ]
    else:
        sci_summary = (
            f"Aquifer is near dynamic equilibrium. Natural recharge ({total_recharge_mm:.2f} mm/day) "
            f"roughly balances extraction and evapotranspiration, resulting in a minimal displacement "
            f"of {net_drawdown:+.2f} meters over {req.simulation_horizon_days} days."
        )
        recommendations = [
            "Continue periodic DWLR telemetry monitoring to detect any seasonal draft spikes.",
            "Calibrate specific yield coefficients against seasonal pumping tests.",
        ]

    how_it_works_steps = [
        {
            "step": "1",
            "title": "Climatic Water Loss (ET)",
            "detail": (
                f"At {req.temperature_c:.1f}°C and {req.relative_humidity_pct:.0f}% relative humidity, "
                f"potential evapotranspiration is {et_mm_day:.2f} mm/day, causing {et_mm_day * 0.25:.2f} mm/day "
                f"of vadose-zone moisture loss."
            ),
        },
        {
            "step": "2",
            "title": "Natural + Managed Recharge",
            "detail": (
                f"Rainfall of {req.precipitation_mm:.1f} mm/day (infiltration factor α={infil_factor:.3f}) "
                f"after ET loss yields {natural_recharge_mm:.2f} mm/day natural recharge, plus "
                f"{req.artificial_recharge_mm_day:.2f} mm/day MAR = {total_recharge_mm:.2f} mm/day total recharge."
            ),
        },
        {
            "step": "3",
            "title": "Aquifer Storage Response (Specific Yield)",
            "detail": (
                f"Pumping of {req.pumping_draft_m3_day:.0f} m³/day ({daily_draft_mm:.2f} mm/day) against recharge "
                f"gives a net balance of {net_balance_mm:+.2f} mm/day. Divided by Specific Yield Sy={sy:.3f}, "
                f"the water table shifts {daily_displacement_m:+.3f} m/day ({net_drawdown:+.2f} m over {req.simulation_horizon_days} days)."
            ),
        },
        {
            "step": "4",
            "title": "AI Risk Classification",
            "detail": (
                f"Feeding the projected depth ({projected_depth:.2f} mbgl) and simulated drawdown metrics into "
                f"the Random Forest classifier yields '{simulated_status}' status "
                f"({status_probs.get(simulated_status, 0.0):.1f}% confidence)."
            ),
        },
    ]

    metric_effects = [
        {
            "metric": "Precipitation",
            "current_value": f"{req.precipitation_mm:.1f} mm/day",
            "affects": "Natural Recharge",
            "impact_summary": f"Produces {natural_recharge_mm:.2f} mm/day effective infiltration at α={infil_factor:.3f}.",
        },
        {
            "metric": "Temperature & Humidity",
            "current_value": f"{req.temperature_c:.1f}°C / {req.relative_humidity_pct:.0f}% RH",
            "affects": "Evapotranspiration (ET)",
            "impact_summary": f"Drives {et_mm_day:.2f} mm/day PET ({et_mm_day * 0.25:.2f} mm/day moisture deficit).",
        },
        {
            "metric": "Pumping Extraction",
            "current_value": f"{req.pumping_draft_m3_day:.0f} m³/day",
            "affects": "Daily Groundwater Draft",
            "impact_summary": f"Extracts {daily_draft_mm:.2f} mm/day across the 10-ha wellfield zone.",
        },
        {
            "metric": "Managed Recharge (MAR)",
            "current_value": f"{req.artificial_recharge_mm_day:.1f} mm/day",
            "affects": "Net Water Balance",
            "impact_summary": f"Combines with natural recharge and draft for {net_balance_mm:+.2f} mm/day net balance.",
        },
        {
            "metric": "Specific Yield (Sy)",
            "current_value": f"Sy = {sy:.3f} ({req.aquifer_type})",
            "affects": "Water Table Displacement",
            "impact_summary": f"Translates net balance into {daily_displacement_m:+.3f} m/day ({net_drawdown:+.2f} m total).",
        },
    ]

    return SimulationResponse(
        station_id=station.id,
        station_name=station.name,
        aquifer_type=req.aquifer_type or station.aquifer_type,
        simulation_horizon_days=req.simulation_horizon_days,
        baseline_depth_mbgl=round(baseline_depth, 2),
        projected_depth_mbgl=projected_depth,
        net_drawdown_m=net_drawdown,
        baseline_status=baseline_status,
        simulated_status=simulated_status,
        risk_transition_occurred=risk_transition,
        status_probabilities=status_probs,
        calculated_et_mm_day=et_mm_day,
        net_water_balance_mm_day=round(net_balance_mm, 2),
        daily_trajectory=trajectory,
        key_predictors=key_predictors,
        scientific_summary=sci_summary,
        policy_recommendations=recommendations,
        how_it_works_steps=how_it_works_steps,
        metric_effects=metric_effects,
    )

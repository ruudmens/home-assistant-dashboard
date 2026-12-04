"""Fake states for the demo Home Assistant. Returns {entity_id: (state, attributes)}.

Everything is relative to "now" so the charts always have upcoming data.
`scenario` flips the demo between looks (used by screenshots.py):
    evening  lights on, music playing, carport lit
    tv       like evening, plus the game room TV on
    day      everything off
"""
import math
from datetime import datetime, timedelta


def build(scenario="evening"):
    now = datetime.now().astimezone()
    if scenario == "xmas":  # matches the faked browser date in screenshots.py
        now = datetime(2026, 12, 20, 19, 0).astimezone()
    iso = lambda dt: dt.isoformat()
    s = {}
    on = scenario in ("evening", "tv", "xmas")

    s["sensor.time"] = (now.strftime("%H:%M"), {})
    s["sensor.date"] = (now.strftime("%Y-%m-%d"), {})

    # ── Lights / scenes / covers ───────────────────────────────────────
    lit = lambda b: ("on", {"brightness": b, "color_mode": "brightness", "supported_color_modes": ["brightness"]})
    off = ("off", {"supported_color_modes": ["brightness"]})
    s["light.living_room"] = lit(200) if on else off
    s["light.game_room"] = lit(140) if on else off
    s["light.bedroom"] = lit(120) if scenario == "evening" else off
    s["light.carport_light_0"] = lit(255) if scenario in ("evening", "xmas") else off
    s["light.carport_light_1"] = off
    for name in ("cooking", "cozy", "gameboard"):
        s[f"input_boolean.scene_{name}"] = ("off", {})
    for name in ("lights_on", "sleep_mode", "cooking_mode", "cozy_mode", "gameboard_mode"):
        s[f"scene.{name}"] = ("scening", {})
    s["cover.living_room_curtains"] = ("open", {"current_position": 100, "device_class": "curtain"})
    s["cover.bedroom_curtains"] = (("closed", 0) if scenario == "evening" else ("open", 100))[0:1] + ({"current_position": 0 if scenario == "evening" else 100, "device_class": "curtain"},)

    # ── Media / vacuum ────────────────────────────────────────────────
    s["media_player.living_room_media_player"] = ("playing" if on else "paused", {"source": "Radio"})
    s["button.living_room_radio_preset"] = ("unknown", {})
    s["media_player.game_room_tv"] = ("playing", {"app_name": "Netflix"}) if scenario == "tv" else ("off", {})
    s["vacuum.robot_vacuum"] = ("docked", {"friendly_name": "Robot Vacuum"})
    s["sensor.robot_vacuum_battery"] = ("87", {"unit_of_measurement": "%"})

    # ── Energy price (48 h, hourly) ───────────────────────────────────
    start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    data = []
    for i in range(48):
        t = start + timedelta(hours=i)
        hr = t.hour
        p = (0.55 + 0.35 * math.sin((hr - 7) / 24 * 2 * math.pi)
             + (0.45 if 17 <= hr <= 20 else 0) + (0.25 if 7 <= hr <= 9 else 0) + 0.04 * (i // 24))
        data.append({"start_time": t.strftime("%Y-%m-%d %H:%M:%S"), "price_per_kwh": round(max(p, 0.08), 3)})
    cur = next((d for d in data if d["start_time"][:13] == now.strftime("%Y-%m-%d %H")), data[0])
    s["sensor.electricity_prices"] = (str(cur["price_per_kwh"]),
                                      {"data": data, "unit_of_measurement": "SEK/kWh", "friendly_name": "Electricity prices"})

    # ── Weather ───────────────────────────────────────────────────────
    s["weather.forecast_home"] = ("partlycloudy", {"temperature": 4.2, "friendly_name": "Forecast Home"})
    hours = []
    for i in range(24):
        t = now.replace(minute=0, second=0, microsecond=0) + timedelta(hours=i)
        hours.append({"t": iso(t), "temp": round(3.5 + 2.8 * math.sin((t.hour - 9) / 24 * 2 * math.pi), 1),
                      "cond": "cloudy" if i % 7 < 4 else "partlycloudy", "rain": 0.6 if 15 <= i <= 17 else 0})
    s["sensor.weather_card"] = ("partlycloudy", {"temperature": 4.2, "high": 6.1, "low": 0.8, "hours": hours})

    # ── Car ───────────────────────────────────────────────────────────
    s["sensor.car_battery"] = ("62", {"unit_of_measurement": "%"})
    s["sensor.car_distance_to_empty_battery"] = ("46", {"unit_of_measurement": "km"})
    s["sensor.car_distance_to_empty_tank"] = ("480", {"unit_of_measurement": "km"})
    s["sensor.car_fuel_amount"] = ("38", {"unit_of_measurement": "L"})
    s["sensor.car_charging_connection_status"] = ("connected", {})
    s["sensor.car_charging_status"] = ("charging", {})
    s["sensor.car_estimated_charging_time"] = ("95", {"unit_of_measurement": "min"})
    s["sensor.car_target_battery_charge_level"] = ("80", {"unit_of_measurement": "%"})
    s["sensor.car_charging_power"] = ("7200", {"unit_of_measurement": "W"})
    s["sensor.car_charging_type"] = ("ac", {})
    s["lock.car"] = ("locked", {"friendly_name": "Car lock"})
    s["device_tracker.car"] = ("home", {})
    s["button.car_start_climatisation"] = ("unknown", {})
    s["button.car_stop_climatisation"] = ("unknown", {})
    for part in ("door_front_left", "door_front_right", "door_rear_left", "door_rear_right", "tailgate", "bonnet",
                 "window_front_left", "window_front_right", "window_rear_left", "window_rear_right", "sunroof"):
        s[f"binary_sensor.car_{part}"] = ("off", {"friendly_name": "Car " + part.replace("_", " ")})

    # ── Ventilation ───────────────────────────────────────────────────
    s["sensor.vent_fan_level"] = ("Normal", {"index": 2, "reason": "CO2 steady"})
    s["input_select.house_mode"] = ("Home", {"options": ["Home", "Away", "Night"]})
    for k, v, u in [("outdoor_temperature", 2.1, "°C"), ("heat_recovery_temperature", 17.8, "°C"),
                    ("supply_air_temperature", 19.4, "°C"), ("indoor_temp", 21.2, "°C"), ("co2", 640, "ppm"),
                    ("humidity", 41, "%"), ("current_supply_fan_power", 46, "%"), ("current_exhaust_fan_power", 44, "%"),
                    ("supply_flow_est", 38, "l/s"), ("exhaust_flow_est", 36, "l/s"),
                    ("current_heat_cold_recovery_power", 82, "%"), ("recycle_efficiency", 78, "%"),
                    ("current_heating_power", 0, "%"), ("heater_load_daily", 0.4, "%h"),
                    ("target_setpoint", 20.5, "°C"), ("achievable_supply_temp", 19.4, "°C")]:
        s[f"sensor.vent_{k}"] = (str(v), {"unit_of_measurement": u})
    s["climate.ventilation"] = ("heat", {"temperature": 20.5, "current_temperature": 21.2, "hvac_modes": ["heat", "off"]})
    s["input_number.vent_setpoint_trim"] = ("0.5", {"min": -3, "max": 3, "step": 0.5})
    for k, v in [("automation_enabled", "on"), ("setpoint_control_enabled", "on"), ("manual_override", "off")]:
        s[f"input_boolean.vent_{k}"] = (v, {})
    s["input_boolean.house_away"] = ("off", {})
    s["input_datetime.vent_override_until"] = ("unknown", {"timestamp": 0})
    s["binary_sensor.vent_night_cooling_active"] = ("off", {})
    for sc in ("boost_30min", "away", "home"):
        s[f"script.vent_{sc}"] = ("off", {})

    # ── Garage ────────────────────────────────────────────────────────
    s["climate.garage_heat_pump"] = ("heat", {
        "current_temperature": 6.5, "temperature": 9, "min_temp": 5, "max_temp": 30, "target_temp_step": 1,
        "hvac_modes": ["off", "heat", "cool", "auto", "dry", "fan_only"], "hvac_action": "heating",
        "fan_modes": ["auto", "low", "medium", "high"], "fan_mode": "auto",
        "swing_modes": ["off", "vertical", "horizontal", "both"], "swing_mode": "off",
        "supported_features": 41, "friendly_name": "Garage heat pump"})
    s["sensor.garage_frost_plan"] = ("scheduled", {
        "start": iso(now + timedelta(hours=5)), "duration_min": 90, "horizon_end": iso(now + timedelta(hours=36)),
        "deadline": iso(now + timedelta(hours=9)), "mode": "plan"})
    s["input_boolean.garage_frost_enabled"] = ("on", {})
    s["input_boolean.garage_frost_manual"] = ("off", {})
    s["input_select.garage_frost_expected"] = ("idle", {"options": ["idle", "heat"]})
    s["input_datetime.garage_frost_run_start"] = ("unknown", {"timestamp": 0})
    s["input_datetime.garage_frost_run_stop"] = ("unknown", {"timestamp": int((now - timedelta(hours=20)).timestamp())})
    s["input_number.garage_frost_block_duration"] = ("90", {})
    s["input_number.garage_frost_min_temp"] = ("3", {})
    s["input_number.garage_frost_tau"] = ("38", {})
    s["input_number.garage_frost_heat_rate"] = ("2.4", {})
    s["sensor.garage_frost_indoor_temp"] = ("6.5", {"unit_of_measurement": "°C"})
    s["sensor.garage_frost_outdoor_temp"] = ("-1.8", {"unit_of_measurement": "°C"})
    return s

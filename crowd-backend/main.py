from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import asyncio
import random
import json
import joblib
from pydantic import BaseModel
import os

app = FastAPI(title="Bengaluru Crowd Management API")

# Allow CORS for real-time frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

HOTSPOTS = [
    "Commercial Street", "MG Road", "Brigade Road", "Indiranagar", 
    "Koramangala", "UB City", "VV Puram Food Street", "Lalbagh Botanical Garden", 
    "Cubbon Park", "ISKCON", "Bull Temple", "Ranga Shankara", "Fun World"
]

HOTSPOTS_COORDS = {
  "Commercial Street": [12.9822, 77.6083],
  "MG Road": [12.9716, 77.5946],
  "Brigade Road": [12.9738, 77.6075],
  "Indiranagar": [12.9784, 77.6408],
  "Koramangala": [12.9279, 77.6271],
  "UB City": [12.9719, 77.5960],
  "VV Puram Food Street": [12.9482, 77.5756],
  "Lalbagh Botanical Garden": [12.9507, 77.5848],
  "Cubbon Park": [12.9779, 77.5952],
  "ISKCON": [13.0098, 77.5511],
  "Bull Temple": [12.9366, 77.5683],
  "Ranga Shankara": [12.9238, 77.5855],
  "Fun World": [13.0076, 77.5902]
}

import urllib.request
import urllib.parse
import json

GOOGLE_MAPS_API_KEY = "AIzaSyABBjCZkcODLrGPH8Kjivc3CEaF2TnpQuQ"

def get_live_traffic_multiplier(destination: str):
    """
    Queries Google maps from Majestic Bus Stand to the target hotspot 
    to calculate current traffic delays vs normal time.
    """
    origin_encoded = urllib.parse.quote("Majestic Bus Stand, Bengaluru")
    dest_encoded = urllib.parse.quote(f"{destination}, Bengaluru")
    
    url = f"https://maps.googleapis.com/maps/api/distancematrix/json?origins={origin_encoded}&destinations={dest_encoded}&departure_time=now&key={GOOGLE_MAPS_API_KEY}"
    
    try:
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode())
            element = data['rows'][0]['elements'][0]
            
            if element['status'] == 'OK' and 'duration_in_traffic' in element:
                standard_time = element['duration']['value']
                traffic_time = element['duration_in_traffic']['value']
                
                # Calculate ratio (e.g. 1.5 means 50% longer due to traffic)
                return max(1.0, float(traffic_time) / float(standard_time))
            
            return 1.0
    except Exception as e:
        print("Google API Error:", e)
        return 1.0

@app.get("/api/live-traffic/{location}")
def get_live_traffic(location: str):
    multiplier = get_live_traffic_multiplier(location)
    status = "Normal"
    if multiplier > 1.25:
        status = "Heavy Traffic (Delayed)"
    elif multiplier > 1.05:
        status = "Moderate Congestion"
        
    return {
        "location": location, 
        "multiplier": round(multiplier, 2),
        "status": status
    }

@app.get("/")
def root():
    return {"message": "Welcome to the Bengaluru Crowd Management Platform API"}

# WebSocket Endpoint for Live Updates
@app.websocket("/ws/live-updates")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            # Simulate a surge in a random hotspot occasionally
            if random.random() < 0.3:  # 30% chance every 5 seconds
                surge_data = {
                    "type": "surge_alert",
                    "location": random.choice(HOTSPOTS),
                    "crowd_density": random.randint(300, 1000), # highly crowded
                    "severity": random.choice(["high", "critical"]),
                    "message": "Sudden crowd surge detected!"
                }
                await websocket.send_text(json.dumps(surge_data))
            
            await asyncio.sleep(5)
    except WebSocketDisconnect:
        print("Client disconnected")

# Load ML Models if exists
model, le_loc, le_event = None, None, None
explainer = None
SHAP_ERR = None

if os.path.exists("models/rf_crowd_model.pkl"):
    model = joblib.load("models/rf_crowd_model.pkl")
    le_loc = joblib.load("models/le_loc.pkl")
    le_event = joblib.load("models/le_event.pkl")
    try:
        import shap
        explainer = shap.TreeExplainer(model)
        print(">>> SHAP XAI SYSTEM LOADED SUCCESSFULLY")
    except Exception as e:
        import traceback
        SHAP_ERR = traceback.format_exc()
        print("SHAP Load Error:", e)

class PredictionRequest(BaseModel):
    hour: int
    day_of_week: int
    is_weekend: int
    location: str
    event: str
    traffic_volume: int

@app.post("/predict-crowd")
def predict_crowd(req: PredictionRequest):
    if not model:
        return {"error": "Model not trained yet."}
    
    try:
        loc_encoded = le_loc.transform([req.location])[0]
        event_encoded = le_event.transform([req.event])[0]
        
        # Check LIVE Google Maps traffic congestion metric
        multiplier = get_live_traffic_multiplier(req.location)
        
        # Override and compound the requested traffic volume if the API detects massive live city delays
        final_traffic_volume = req.traffic_volume
        if multiplier > 1.1:
            # If traffic takes 50% longer (1.5x), the volume is compounded significantly
            final_traffic_volume = int(req.traffic_volume * (multiplier ** 2))
            print(f">>> GOOGLE MAPS DETECTED TRAFFIC DELAY: Multiplier = {multiplier:.2f}x! Scaling Traffic from {req.traffic_volume} to {final_traffic_volume}")

        import numpy as np
        features = np.array([[req.hour, req.day_of_week, req.is_weekend, loc_encoded, event_encoded, final_traffic_volume]])
        prediction = model.predict(features)[0]
        
        # Calculate SHAP explainability
        shap_data = []
        if explainer:
            try:
                sv = explainer.shap_values(features)[0]
                feature_names = ["Time of Day", "Day of Week", "Weekend Status", "Location Profile", "Event Gravity", "Live Traffic Volume"]
                
                for i, name in enumerate(feature_names):
                    shap_data.append({
                        "feature": name,
                        "impact": float(sv[i])
                    })
                # Sort by highest absolute impact
                shap_data = sorted(shap_data, key=lambda x: abs(x["impact"]), reverse=True)
            except Exception as e:
                import traceback
                shap_data.append({"feature": "SHAP_PARSE_ERR", "impact": str(traceback.format_exc())})
        else:
            shap_data.append({"feature": "SHAP_LOAD_ERR", "impact": str(SHAP_ERR)})
        
        return {
            "predicted_crowd_density": int(prediction),
            "severity": "critical" if prediction > 80000 else "high" if prediction > 30000 else "normal",
            "shap_explainability": shap_data
        }
    except Exception as e:
        return {"error": str(e)}

class AllocationRequest(BaseModel):
    total_personnel: int
    crowd_density: int
    severity: str
    location: str

import math

MEDICAL_BASES = [
  { "id": 'H1', "name": 'Bowring and Lady Curzon Hospital', "lat": 12.9818, "lng": 77.6015, "contact": '080-2559-1362' },
  { "id": 'H2', "name": 'Fortis Hospital (Cunningham Rd)', "lat": 12.9862, "lng": 77.5959, "contact": '080-4199-4444' },
  { "id": 'H3', "name": 'Victoria Hospital', "lat": 12.9580, "lng": 77.5710, "contact": '080-2670-1150' },
  { "id": 'H4', "name": 'St John Medical College', "lat": 12.9304, "lng": 77.6189, "contact": '080-2206-5000' },
  { "id": 'H5', "name": 'Chinmaya Mission Hospital', "lat": 12.9782, "lng": 77.6385, "contact": '080-2528-0461' },
  { "id": 'H6', "name": 'Manipal Hospital', "lat": 12.9591, "lng": 77.6407, "contact": '080-2502-4444' },
  { "id": 'H7', "name": 'Apollo Cradle', "lat": 12.9351, "lng": 77.6245, "contact": '080-4030-2222' },
  { "id": 'H8', "name": 'NIMHANS', "lat": 12.9377, "lng": 77.5947, "contact": '080-2699-5000' },
]

@app.post("/allocate-resources")
def allocate_resources(req: AllocationRequest):
    # Determine split
    if req.severity == "critical":
        traffic_police = int(req.total_personnel * 0.3)
        riot_control = int(req.total_personnel * 0.4)
        medical_response = req.total_personnel - traffic_police - riot_control
    elif req.severity == "high":
        traffic_police = int(req.total_personnel * 0.4)
        riot_control = int(req.total_personnel * 0.2)
        medical_response = req.total_personnel - traffic_police - riot_control
    else:
        traffic_police = int(req.total_personnel * 0.6)
        riot_control = int(req.total_personnel * 0.1)
        medical_response = req.total_personnel - traffic_police - riot_control
        
    # Generate scatter points for personnel
    deployments = []
    base_lat, base_lng = HOTSPOTS_COORDS.get(req.location, [12.9716, 77.5946])
    
    # helper for scattering points randomly within ~500m
    def scatter(lat, lng):
        r = 0.005 * math.sqrt(random.random())
        theta = random.random() * 2 * math.pi
        return round(lat + r * math.cos(theta), 6), round(lng + r * math.sin(theta), 6)
        
    pid = 1
    for count, tag in [(traffic_police, "Traffic Police"), (riot_control, "Riot Control"), (medical_response, "Medical Unit")]:
        for _ in range(count):
            plat, plng = scatter(base_lat, base_lng)
            deployments.append({
                "id": f"UNIT-{pid}",
                "role": tag,
                "lat": plat,
                "lng": plng
            })
            pid += 1

    # Generate ambulance locations on the perimeter
    ambulances = []
    amb_count = 5 if req.severity == "critical" else 3 if req.severity == "high" else 1
    for i in range(1, amb_count + 1):
        # Slightly larger radius for emergency staging areas
        r = 0.008 * math.sqrt(random.random())
        theta = random.random() * 2 * math.pi
        ambulances.append({
            "id": f"AMB-{i}",
            "role": "Ambulance Station",
            "lat": round(base_lat + r * math.cos(theta), 6),
            "lng": round(base_lng + r * math.sin(theta), 6)
        })
        
    def haversine(lat1, lon1, lat2, lng2):
        R = 6371  # Earth radius in kilometers
        dLat = math.radians(lat2 - lat1)
        dLon = math.radians(lng2 - lon1)
        a = math.sin(dLat/2) * math.sin(dLat/2) + \
            math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * \
            math.sin(dLon/2) * math.sin(dLon/2)
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
        return R * c
        
    nearest_hospitals = []
    for h in MEDICAL_BASES:
        dist = haversine(base_lat, base_lng, h["lat"], h["lng"])
        eta = max(1, int((dist / 30) * 60)) # assuming 30km/h
        nearest_hospitals.append({
            "name": h["name"],
            "contact": h["contact"],
            "distance": round(dist, 1),
            "eta": eta,
            "capacity": random.randint(40, 95),
            "active_units": random.randint(1, 4)
        })
    nearest_hospitals = sorted(nearest_hospitals, key=lambda x: x["distance"])[:3]

    return {
        "strategy": {
            "traffic_police_count": traffic_police,
            "riot_control_count": riot_control,
            "medical_response_count": medical_response,
            "deployments": deployments,
            "ambulances": ambulances,
            "nearest_hospitals": nearest_hospitals,
            "recommended_precautions": [
                "Deploy drones for aerial surveillance." if req.severity in ["high", "critical"] else "Standard patrols.",
                "Erect temporary barricades." if req.severity == "critical" else "Keep emergency lanes open."
            ]
        }
    }

class DispatchRequest(BaseModel):
    location: str

@app.post("/dispatch-qrt")
def dispatch_qrt(req: DispatchRequest):
    base_lat, base_lng = HOTSPOTS_COORDS.get(req.location, [12.9716, 77.5946])
    
    # Tracking dynamic rapid support base
    base = random.choice(MEDICAL_BASES)
    
    def haversine(lat1, lon1, lat2, lng2):
        R = 6371  
        dLat = math.radians(lat2 - lat1)
        dLon = math.radians(lng2 - lon1)
        a = math.sin(dLat/2) * math.sin(dLat/2) + \
            math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * \
            math.sin(dLon/2) * math.sin(dLon/2)
        c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
        return R * c
        
    dist = haversine(base_lat, base_lng, base["lat"], base["lng"])
    eta = max(1, int((dist / 40) * 60)) # Quick Response Vehicles cutting through traffic
    
    return {
        "status": "DISPATCHED",
        "team_id": f"QRT-Alpha-{random.randint(10, 99)}",
        "origin_base": base["name"],
        "destination": req.location,
        "eta_mins": eta,
        "personnel_count": random.randint(4, 12)
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

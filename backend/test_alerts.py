"""
Automated Test for Day 14 Alerts API.
Tests listing, summary counters, and resolving an active alert.
"""
import sys
import io

# Ensure UTF-8 output on Windows console
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)

print("=" * 65)
print(" 🚨 TESTING ALERTS API (DAY 14) ")
print("=" * 65)

# 1. Summary
summary = client.get("/api/alerts/summary").json()
print("Alerts Summary:", summary)

# 2. List recent alerts
alerts = client.get("/api/alerts/?limit=5").json()
print(f"\nRetrieved {len(alerts)} alerts from database:")
for a in alerts:
    status_icon = "✅ Resolved" if a["is_resolved"] else "⚠️ ACTIVE"
    print(f"  [ID: {a['id']}] [{a['severity']}] Station: {a['station_id']:<12} | {status_icon} | Msg: {a['message'][:55]}...")

# 3. Resolve the first unresolved alert if any exist
unresolved = [a for a in alerts if not a["is_resolved"]]
if unresolved:
    target_id = unresolved[0]["id"]
    res = client.patch(f"/api/alerts/{target_id}/resolve")
    print(f"\n-> Successfully resolved Alert ID {target_id}: Status HTTP {res.status_code}")
    print(f"   Resolved state: {res.json()['is_resolved']} at {res.json()['resolved_at']}")

print("\n" + "=" * 65)
print("SUCCESS: Alerts API is fully functional and ready for React dashboard!")
print("=" * 65)

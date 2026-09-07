
import requests
session = requests.Session()
res = session.post("http://localhost:3002/api/auth/login", json={"email": "REDACTED_EMAIL", "password": "Admin123!"})
print(res.status_code, res.json(), session.cookies.get_dict())


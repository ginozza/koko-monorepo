
import os

import requests
session = requests.Session()
res = session.post("http://localhost:3002/api/auth/login", json={"email": os.environ["KOKO_EMAIL"], "password": os.environ["KOKO_PASSWORD"]})
print(res.status_code, res.json(), session.cookies.get_dict())


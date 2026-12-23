
import os

import requests
import sys

def upload(code):
    token = os.environ["KOKO_TOKEN"]
    generate_url = "http://localhost:3002/api/instructor/media/generate"
    headers = {"Authorization": f"Bearer {token}"}
    gen_res = requests.post(generate_url, headers=headers, json={"code": code})
    if gen_res.status_code != 200:
        print("Generation failed:", gen_res.text)
        sys.exit(1)
        
    print(gen_res.json()["url"])

if __name__ == "__main__":
    code_path = sys.argv[1]
    with open(code_path, "r", encoding="utf-8") as f:
        code = f.read()
    upload(code)


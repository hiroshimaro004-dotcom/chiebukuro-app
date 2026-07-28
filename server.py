import os
import json
import uuid
from datetime import datetime
from fastapi import FastAPI, Request, Form, HTTPException
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

app = FastAPI(title="ちび袋アプリ - Q&A掲示板")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_FILE = os.path.join(BASE_DIR, "data.json")

# 静的ファイルとテンプレートの設定
app.mount("/static", StaticFiles(directory=os.path.join(BASE_DIR, "static")), name="static")
templates = Jinja2Templates(directory=os.path.join(BASE_DIR, "templates"))

def load_data():
    if not os.path.exists(DATA_FILE):
        return []
    try:
        with open(DATA_FILE, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []

def save_data(data):
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    questions = load_data()
    return templates.TemplateResponse("index.html", {"request": request, "questions": questions})

@app.get("/api/questions")
async def get_questions():
    return load_data()

@app.post("/api/questions")
async def create_question(
    title: str = Form(...),
    category: str = Form(...),
    content: str = Form(...),
    author: str = Form("匿名さん")
):
    questions = load_data()
    new_q = {
        "id": f"q_{uuid.uuid4().hex[:8]}",
        "title": title.strip(),
        "category": category.strip(),
        "content": content.strip(),
        "author": author.strip() if author.strip() else "匿名さん",
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "likes": 0,
        "answers": []
    }
    questions.insert(0, new_q)
    save_data(questions)
    return JSONResponse({"status": "success", "question": new_q})

@app.post("/api/questions/{q_id}/answers")
async def create_answer(
    q_id: str,
    content: str = Form(...),
    author: str = Form("回答者さん")
):
    questions = load_data()
    target_q = next((q for q in questions if q["id"] == q_id), None)
    if not target_q:
        raise HTTPException(status_code=404, detail="Question not found")
    
    new_ans = {
        "id": f"a_{uuid.uuid4().hex[:8]}",
        "author": author.strip() if author.strip() else "回答者さん",
        "content": content.strip(),
        "created_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "likes": 0
    }
    target_q["answers"].append(new_ans)
    save_data(questions)
    return JSONResponse({"status": "success", "answer": new_ans})

@app.post("/api/questions/{q_id}/like")
async def like_question(q_id: str):
    questions = load_data()
    target_q = next((q for q in questions if q["id"] == q_id), None)
    if not target_q:
        raise HTTPException(status_code=404, detail="Question not found")
    target_q["likes"] += 1
    save_data(questions)
    return JSONResponse({"status": "success", "likes": target_q["likes"]})

@app.post("/api/answers/{a_id}/like")
async def like_answer(a_id: str):
    questions = load_data()
    found_ans = None
    for q in questions:
        for a in q.get("answers", []):
            if a["id"] == a_id:
                a["likes"] += 1
                found_ans = a
                break
        if found_ans:
            break
    if not found_ans:
        raise HTTPException(status_code=404, detail="Answer not found")
    save_data(questions)
    return JSONResponse({"status": "success", "likes": found_ans["likes"]})

if __name__ == "__main__":
    import uvicorn
    port = int(os.environ.get("PORT", 8000))
    uvicorn.run("server:app", host="0.0.0.0", port=port, reload=True)

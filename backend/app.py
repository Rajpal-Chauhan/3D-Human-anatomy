from flask import Flask, jsonify
from flask_cors import CORS
from pathlib import Path
import sqlite3, json

app = Flask(__name__)
CORS(app)
DB = Path(__file__).with_name("anatomy.db")

organs = [
("heart","Heart","Circulatory system","Chest cavity, between the lungs.","Pumps blood through the circulatory system.","The heart has four chambers."),
("leftLung","Left lung","Respiratory system","Left side of the chest cavity.","The lungs exchange oxygen and carbon dioxide.","The left lung has two lobes."),
("rightLung","Right lung","Respiratory system","Right side of the chest cavity.","The lungs exchange oxygen and carbon dioxide.","The right lung typically has three lobes."),
("brain","Brain","Nervous system","Inside the skull.","Processes information and coordinates body functions.","The brain and spinal cord form the central nervous system."),
("liver","Liver","Digestive system","Upper right area of the abdomen.","Processes nutrients and produces bile.","The liver is one of the largest internal organs."),
("stomach","Stomach","Digestive system","Upper abdomen, mostly toward the left.","Stores food and mixes it with digestive juices.","Digestion continues in the small intestine.")
]
questions = [
("Which organ pumps blood throughout the body?",["Brain","Heart","Liver","Stomach"],1,"The heart pumps blood through the circulatory system."),
("Which organs are mainly responsible for gas exchange?",["Kidneys","Lungs","Intestines","Bones"],1,"The lungs exchange oxygen and carbon dioxide."),
("Which organ is protected by the skull?",["Brain","Heart","Liver","Stomach"],0,"The skull protects the brain."),
("Which organ produces bile?",["Heart","Liver","Lung","Brain"],1,"The liver produces bile."),
("Which organ is part of the digestive system?",["Stomach","Brain","Heart","Trachea"],0,"The stomach mixes food with digestive juices.")
]

def connection():
    con=sqlite3.connect(DB)
    con.row_factory=sqlite3.Row
    return con

def init_db():
    with connection() as con:
        con.execute('CREATE TABLE IF NOT EXISTS organs (id TEXT PRIMARY KEY, name TEXT, system TEXT, location TEXT, function TEXT, note TEXT)')
        con.execute('CREATE TABLE IF NOT EXISTS quiz_questions (id INTEGER PRIMARY KEY AUTOINCREMENT, question TEXT, options TEXT, answer_index INTEGER, explanation TEXT)')
        con.executemany('INSERT OR IGNORE INTO organs VALUES (?,?,?,?,?,?)', organs)
        count=con.execute('SELECT COUNT(*) FROM quiz_questions').fetchone()[0]
        if count==0:
            con.executemany('INSERT INTO quiz_questions(question,options,answer_index,explanation) VALUES(?,?,?,?)',
                [(q,json.dumps(opts),ans,exp) for q,opts,ans,exp in questions])

@app.get('/api/health')
def health():
    return jsonify({'status':'ok','message':'Anatomy learning API is running'})

@app.get('/api/organs')
def all_organs():
    with connection() as con:
        rows=con.execute('SELECT * FROM organs ORDER BY name').fetchall()
    return jsonify({'organs':[dict(row) for row in rows]})

@app.get('/api/organs/<organ_id>')
def one_organ(organ_id):
    with connection() as con:
        row=con.execute('SELECT * FROM organs WHERE id=?',(organ_id,)).fetchone()
    if row is None:
        return jsonify({'error':'Organ not found'}),404
    return jsonify(dict(row))

@app.get('/api/quiz')
def quiz():
    with connection() as con:
        rows=con.execute('SELECT question,options,answer_index,explanation FROM quiz_questions ORDER BY id').fetchall()
    return jsonify({'questions':[{'question':r['question'],'options':json.loads(r['options']),'answer':r['answer_index'],'explanation':r['explanation']} for r in rows]})

init_db()

if __name__ == '__main__':
    import os
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 5000)), debug=False)

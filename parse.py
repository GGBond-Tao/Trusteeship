# -*- coding: utf-8 -*-
"""Parse the 4 PDF question banks into a structured bank.json."""
import re, json, os, datetime

RAW = r"d:\PythonProject\pythonLianxi\ExamApp\raw"
OUT = r"d:\PythonProject\pythonLianxi\ExamApp\app\data"
os.makedirs(OUT, exist_ok=True)

CN = {"一":1,"二":2,"三":3,"四":4,"五":5,"六":6,"七":7,"八":8,"九":9,"十":10,
      "十一":11,"十二":12,"十三":13,"十四":14,"十五":15,"十六":16,"十七":17,"十八":18,"十九":19}

def cn2int(s):
    return CN.get(s, 0)

def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()

def clean_layout(text):
    lines = []
    for ln in text.splitlines():
        ln = ln.rstrip()
        if re.match(r"^===== PAGE \d+ =====", ln):
            continue
        lines.append(ln)
    indents = [len(ln) - len(ln.lstrip(" ")) for ln in lines if ln.strip()]
    m = min(indents) if indents else 0
    out = []
    for ln in lines:
        if ln.strip():
            out.append(ln[m:] if ln.startswith(" "*m) else ln.lstrip(" "))
        else:
            out.append("")
    res, blank = [], 0
    for ln in out:
        if ln.strip() == "":
            blank += 1
            if blank <= 1:
                res.append("")
        else:
            blank = 0
            res.append(ln)
    return "\n".join(res).strip()

def dedent(s):
    """Remove common leading whitespace from a multi-line block."""
    if not s:
        return s
    lines = s.split("\n")
    nonempty = [l for l in lines if l.strip()]
    if not nonempty:
        return s
    m = min(len(l) - len(l.lstrip(" ")) for l in nonempty)
    if m == 0:
        return s
    out = []
    for l in lines:
        if l.strip():
            out.append(l[m:] if len(l) >= m else l.lstrip(" "))
        else:
            out.append("")
    return "\n".join(out)

# ---------- CHOICE ----------
def parse_choice():
    text = read(os.path.join(RAW, "1_choice.txt"))
    idx = text.find("附：答案速查表")
    if idx != -1:
        text = text[:idx]
    lines = text.splitlines()
    sets, cur_set, cur, state, buf = [], None, None, None, []
    seen = set()
    def flush():
        nonlocal cur, state, buf
        if cur is None:
            buf = []; return
        block = "\n".join(buf).strip()
        if not block:
            buf = []; return
        if state == "stem":
            cur["stem"] = (cur.get("stem","") + "\n" + block).strip()
        elif state == "opt":
            opts = cur["options"]
            if opts:
                last = list(opts)[-1]
                opts[last] = (opts[last] + " " + block.replace("\n"," ")).strip()
        elif state == "ans":
            cur["answer_raw"] = block.replace("\n"," ").strip()
        elif state == "ana":
            cur["analysis"] = (cur.get("analysis","") + " " + block.replace("\n"," ")).strip()
        buf = []
    for ln in lines:
        s = ln.strip()
        if re.match(r"===== PAGE \d+ =====", s):
            continue
        if s == "":
            if buf: flush()
            continue
        mh = re.match(r"^第(.+?)套（题目）$", s)
        if mh:
            flush()
            n = cn2int(mh.group(1))
            cur_set = {"id": n, "name": "第%s套" % mh.group(1), "questions": []}
            sets.append(cur_set); cur = None; state = None; seen = set(); buf = []
            continue
        mq = re.match(r"^(\d+)\.(.*)$", s)
        if mq and cur_set is not None:
            n = int(mq.group(1))
            if n >= 1 and n not in seen and (cur is None or state in ("ans","ana")):
                flush()
                seen.add(n)
                cur = {"no": n, "stem": mq.group(2).strip(), "options": {}, "answer": "", "analysis": ""}
                cur_set["questions"].append(cur); state = "stem"; buf = []
                continue
        mo = re.match(r"^([A-D])、(.*)$", s)
        if mo and cur is not None and state in ("stem","opt"):
            if state == "stem" and buf: flush()
            cur["options"][mo.group(1)] = mo.group(2).strip()
            state = "opt"; buf = []
            continue
        ma = re.match(r"【答案】(.*)$", s)
        if ma and cur is not None:
            flush(); cur["answer_raw"] = ma.group(1).strip(); state = "ans"; buf = []
            continue
        mz = re.match(r"【解析】(.*)$", s)
        if mz and cur is not None:
            flush(); cur["analysis"] = mz.group(1).strip(); state = "ana"; buf = []
            continue
        if re.match(r"^\d{1,3}$", s) and cur is not None:
            continue
        if cur is not None and state is not None:
            buf.append(s)
    flush()
    total = 0
    for st in sets:
        for q in st["questions"]:
            raw = q.pop("answer_raw", "")
            m = re.match(r"([A-D])", raw)
            if m: q["answer"] = m.group(1)
            if "原答案" in raw:
                q["analysis"] = (q.get("analysis","") + "  【更正】" + raw).strip()
            total += 1
    return sets, total

# ---------- CODE (basic / simple) ----------
def parse_code(key):
    text = clean_layout(read(os.path.join(RAW, key + "_layout.txt")))
    lines = text.splitlines()
    sets, cur_set, cur, state, buf = [], None, None, None, []
    seen = set()
    def flush():
        nonlocal cur, state, buf
        if cur is None:
            buf = []; return
        block = "\n".join(buf)
        if state == "stem":
            cur["stem"] = (cur.get("stem","") + "\n" + block).strip()
        elif state == "template":
            cur["template"] = (cur.get("template","") + "\n" + block).strip()
        elif state == "answer":
            cur["answer"] = (cur.get("answer","") + "\n" + block).strip()
        elif state == "analysis":
            cur["analysis"] = (cur.get("analysis","") + "\n" + block).strip()
        buf = []
    for ln in lines:
        s = ln.rstrip()
        st = s.strip()
        mh = re.match(r"^第(.+?)套$", st)
        if mh:
            flush()
            n = cn2int(mh.group(1))
            cur_set = {"id": n, "name": "第%s套" % mh.group(1), "questions": []}
            sets.append(cur_set); cur = None; state = None; seen = set(); buf = []
            continue
        if cur_set is None:
            continue
        mq = re.match(r"^(\d+)(?=[\u4e00-\u9fff])", st)
        if mq and (cur is None or state in ("answer","analysis")):
            n = int(mq.group(1))
            if n >= 1 and n not in seen:
                flush(); seen.add(n)
                cur = {"no": n, "stem": st, "template": "", "answer": "", "analysis": ""}
                cur_set["questions"].append(cur); state = "stem"; buf = []
                continue
        if st.startswith("代码模板："):
            flush(); state = "template"
            extra = st[len("代码模板："):].strip()
            buf = [extra] if extra else []
            continue
        if st.startswith("【参考答案】"):
            flush(); state = "answer"
            extra = st[len("【参考答案】"):].strip()
            buf = [extra] if extra else []
            continue
        if st.startswith("【解析】"):
            flush(); state = "analysis"
            extra = st[len("【解析】"):].strip()
            buf = [extra] if extra else []
            continue
        if re.match(r"^\d{1,3}$", st):
            continue
        if st == "":
            if buf: flush()
            continue
        if cur is not None and state is not None:
            buf.append(s)
    flush()
    total = sum(len(st["questions"]) for st in sets)
    return sets, total

# ---------- COMPREHENSIVE ----------
def parse_comprehensive():
    text = clean_layout(read(os.path.join(RAW, "4_comprehensive_layout.txt")))
    lines = text.splitlines()
    sets = []
    cur_set, cur = None, None
    problems, cur_prob = [], None
    in_answer = False
    i = 0
    while i < len(lines):
        s = lines[i].rstrip(); st = s.strip()
        mh = re.match(r"^第(.+?)套（.*?）$", st)
        if mh:
            if cur_set is not None and cur is not None:
                cur["problems"] = problems
                cur_set["questions"].append(cur)
            n = cn2int(mh.group(1))
            cur_set = {"id": n, "name": "第%s套" % mh.group(1), "questions": []}
            sets.append(cur_set)
            cur = {"no": 1, "intro": "", "problems": []}
            problems = []; cur_prob = None; in_answer = False
            i += 1; continue
        if cur_set is None:
            i += 1; continue
        if st == "参考答案与解析":
            in_answer = True
            i += 1; continue
        mp = re.match(r"^问题(\d)（\d+分）$", st)
        if mp and not in_answer:
            pno = int(mp.group(1))
            cur_prob = {"no": pno, "q": "", "template": "", "answer": "", "analysis": ""}
            problems.append(cur_prob)
            i += 1; continue
        ma = re.match(r"^◆问题(\d)参考答案$", st)
        if ma and in_answer:
            pno = int(ma.group(1))
            target = None
            for p in problems:
                if p["no"] == pno: target = p; break
            if target is None:
                target = {"no": pno, "q": "", "template": "", "answer": "", "analysis": ""}
                problems.append(target)
            cur_prob = target
            i += 1; continue
        if re.match(r"^\d{1,3}$", st) or st == "":
            i += 1; continue
        if not in_answer:
            if cur_prob is None:
                cur["intro"] = (cur["intro"] + "\n" + st).strip()
            else:
                cur_prob["q"] = (cur_prob["q"] + "\n" + st).strip()
        else:
            if cur_prob is not None:
                if st.startswith("·"):
                    cur_prob["analysis"] = (cur_prob["analysis"] + "\n" + st[1:].strip()).strip()
                elif not st.startswith("◆"):
                    cur_prob["answer"] = (cur_prob["answer"] + "\n" + s).strip()
        i += 1
    if cur_set is not None and cur is not None:
        cur["problems"] = problems
        cur_set["questions"].append(cur)
    for st in sets:
        for q in st["questions"]:
            for p in q["problems"]:
                qtext = p["q"]
                idx = qtext.find("# 以下代码为提示框架")
                if idx == -1: idx = qtext.find("# 请在")
                if idx != -1:
                    p["template"] = qtext[idx:].strip()
                    p["q"] = qtext[:idx].strip()
                else:
                    p["q"] = qtext
            # the shared template block usually lands on the last problem; split it per problem
            combined = "\n".join(p["template"] for p in q["problems"] if p["template"])
            for p in q["problems"]:
                p["template"] = ""
            chunks = [c.strip() for c in re.split(r'(?=# 以下代码为提示框架)', combined) if c.strip()]
            for i, p in enumerate(q["problems"]):
                if i < len(chunks):
                    p["template"] = chunks[i]
                elif i == len(q["problems"]) - 1 and combined:
                    p["template"] = combined.strip()
            for p in q["problems"]:
                p["q"] = dedent(p["q"])
                p["template"] = dedent(p["template"])
                p["answer"] = dedent(p["answer"])
                p["analysis"] = dedent(p["analysis"])
    total = sum(len(st["questions"]) for st in sets)
    return sets, total

def dedent_code_sets(sets):
    for st in sets:
        for q in st["questions"]:
            for k in ("stem", "template", "answer", "analysis"):
                if k in q:
                    q[k] = dedent(q[k])
    return sets

choice_sets, c_total = parse_choice()
basic_sets, b_total = parse_code("2_basic")
simple_sets, s_total = parse_code("3_simple")
comp_sets, comp_total = parse_comprehensive()
basic_sets = dedent_code_sets(basic_sets)
simple_sets = dedent_code_sets(simple_sets)

bank = {
    "meta": {
        "title": "Python 期末题库",
        "subtitle": "计算机二级 Python · 选择 / 操作 / 应用 / 综合",
        "generated": datetime.datetime.now().strftime("%Y-%m-%d"),
    },
    "categories": [
        {"id":"choice","name":"选择题","icon":"📝","desc":"19套共 %d 题，可在线作答判分"%c_total, "sets":choice_sets},
        {"id":"basic","name":"基本操作题","icon":"💻","desc":"19套共 %d 题，代码填空"%b_total, "sets":basic_sets},
        {"id":"simple","name":"简单应用题","icon":"🧩","desc":"19套共 %d 题"%s_total, "sets":simple_sets},
        {"id":"comprehensive","name":"综合运用题","icon":"🚀","desc":"19套，每套含3个问题","sets":comp_sets},
    ],
}
with open(os.path.join(OUT, "bank.json"), "w", encoding="utf-8") as f:
    json.dump(bank, f, ensure_ascii=False, indent=1)
print("choice:", c_total, " basic:", b_total, " simple:", s_total, " comprehensive:", comp_total)
print("bank.json size:", os.path.getsize(os.path.join(OUT,"bank.json")))

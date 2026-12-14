"""Keep presentation metadata and excerpts tied to the reviewed SQL source."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sql = (root / 'public/assets/Project_Final_v3.sql').read_text(encoding='utf-8')
tables = []
for match in re.finditer(r'CREATE TABLE (\w+)\s*\((.*?)\n\);', sql, re.S):
    name, body = match.groups()
    columns = []
    composite = re.search(r'^\s*PRIMARY KEY\s*\(([^)]+)\)', body, re.M)
    pk = [v.strip() for v in composite[1].split(',')] if composite else []
    for column in re.finditer(r'^\s*(\w+)\s+((?:N?VARCHAR\(\d+\)|DECIMAL\(\d+,\d+\)|INT|DATE|BIT))([^\n]*)', body, re.M):
        field, datatype, suffix = column.groups()
        altered = re.search(r'ALTER TABLE ' + name + r'\s+ALTER COLUMN ' + field + r'\s+(\S+)', sql)
        columns.append({'name': field, 'type': altered[1] if altered else datatype, 'pk': 'PRIMARY KEY' in suffix or field in pk, 'nullable': 'NOT NULL' not in suffix and 'PRIMARY KEY' not in suffix and field not in pk, 'unique': 'UNIQUE' in suffix or bool(re.search(r'ALTER TABLE ' + name + r'\s+ADD CONSTRAINT \w+ UNIQUE \(' + field + r'\)', sql)), 'check': re.search(r'CHECK\s*\((.*)\)', suffix)[1] if 'CHECK' in suffix else None, 'default': re.search(r'DEFAULT\s+(.+?)(?:,|$)', suffix)[1] if 'DEFAULT' in suffix else None, 'identity': 'IDENTITY' in suffix})
    fks = []
    for fk in re.finditer(r'CONSTRAINT (\w+) FOREIGN KEY \((\w+)\)\s+REFERENCES (\w+)\((\w+)\)(\s+ON DELETE CASCADE)?', body):
        constraint, column, target, key, cascade = fk.groups()
        fks.append({'name': constraint, 'column': column, 'target': target, 'key': key, 'onDelete': 'CASCADE' if cascade else 'NO ACTION'})
    checks = re.findall(r'CONSTRAINT (\w+)\s+CHECK\s*\(([^\n]+)\)', body)
    tables.append({'name': name, 'columns': columns, 'foreignKeys': fks, 'checks': [{'name': n, 'expression': expr} for n, expr in checks], 'ddl': match[0], 'kind': 'weak' if name == 'PRIZE' else 'junction' if name in ['REGISTRATION', 'SPONSORSHIP', 'MATCH_TEAM', 'PLAYER_STATS'] else 'core'})

def excerpt(pattern):
    match = re.search(pattern, sql, re.S)
    if not match:
        raise ValueError('SQL excerpt missing: ' + pattern)
    return match[0].strip()

output = {'source': 'Project_Final_v3.sql', 'tables': tables, 'dml': [
    {'title': 'Parent records / GAME', 'code': excerpt(r'INSERT INTO GAME .*?;')},
    {'title': 'Dependent records / PLAYER', 'code': excerpt(r'INSERT INTO PLAYER\s.*?;')},
    {'title': 'Targeted salary update', 'code': excerpt(r'UPDATE PLAYER\s.*?;')},
    {'title': 'Withdraw a registration', 'code': excerpt(r'DELETE FROM REGISTRATION\s.*?;')},
], 'setup': excerpt(r'CREATE DATABASE EsportsTournamentDB_Reviewed;'), 'alter': excerpt(r'ALTER TABLE TEAM\s+ALTER COLUMN Name.*?ADD CONSTRAINT team_name_uq UNIQUE \(Name\);')}
assert len(tables) == 12
assert sum(len(t['foreignKeys']) for t in tables) == 13
(root / 'src/components/diagrams/defenseSql.json').parent.mkdir(parents=True, exist_ok=True)
(root / 'src/components/diagrams/defenseSql.json').write_text(json.dumps(output, indent=2), encoding='utf-8')
print('Extracted 12 tables, 13 foreign keys, exact constraints, and 4 DML excerpts.')

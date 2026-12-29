import osmium,json,sys,re
class H(osmium.SimpleHandler):
 def relation(self,r):
  t=dict(r.tags)
  if t.get('route')!='road' or t.get('network')!='IN:SH:KA': return
  num=re.search(r'Highway\s*(\d+[A-Za-z]?)',t.get('name',''),re.I)
  if not num:return
  name='SH'+num.group(1).upper(); ref=t.get('ref',''); explicit=re.search(r'(?:SH\s*)?(\d+[A-Za-z]?)',ref,re.I)
  if explicit and explicit.group(1).upper()!=num.group(1).upper(): print('AMBIGUOUS',r.id,ref,t.get('name'),file=sys.stderr);return
  rows.append({'id':r.id,'ref':name,'members':[str(m.ref) for m in r.members if m.type=='w']})
rows=[];H().apply_file(sys.argv[1]);print(json.dumps(rows))

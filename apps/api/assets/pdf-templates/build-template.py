"""Builds tocumen-solicitud-unica.pdf (clean, unencrypted, no personal data) from
the filled reference form in docs/references. Requires pypdf.
Usage (from repo root):
  python -I apps/api/assets/pdf-templates/build-template.py \
    "docs/references/Permiso EcharstInstalación de relojes 16 de julio 2025.pdf" \
    apps/api/assets/pdf-templates/tocumen-solicitud-unica.pdf"""
import sys
from pypdf import PdfReader, PdfWriter
from pypdf.generic import NameObject, ArrayObject, DictionaryObject, TextStringObject, StreamObject, FloatObject

src, out = sys.argv[1], sys.argv[2]
reader = PdfReader(src)
if reader.is_encrypted:
    reader.decrypt('')
writer = PdfWriter(clone_from=reader)

def terminal(a):
    return a if '/T' in a else a['/Parent'].get_object()

def ft(f):
    return f.get('/FT') or (f['/Parent'].get_object().get('/FT') if '/Parent' in f else None)

def flags(f):
    v = f.get('/Ff')
    if v is None and '/Parent' in f: v = f['/Parent'].get_object().get('/Ff')
    return int(v or 0)

stats = {'removed_annots': 0, 'text': 0, 'check': 0, 'push': 0}
for page in writer.pages:
    annots = page.get('/Annots')
    if annots is None: continue
    keep = ArrayObject()
    for ref in annots:
        a = ref.get_object()
        if a.get('/Subtype') != '/Widget':
            stats['removed_annots'] += 1
            continue
        keep.append(ref)
        f = terminal(a)
        t = ft(f)
        fl = flags(f)
        for k in ('/V', '/RV'):
            if k in f: del f[k]
        if t == '/Tx':
            stats['text'] += 1
            if '/AP' in a: del a['/AP']
            f[NameObject('/DA')] = TextStringObject('/Helv 0 Tf 0 g')
            if '/DA' in a and a is not f: del a['/DA']
        elif t == '/Btn' and fl & 65536:  # pushbutton (logo / ID-copy image boxes)
            stats['push'] += 1
            # Empty appearance: image boxes are drawn by the renderer; an empty
            # stream keeps pdf-lib's flatten/removeField from failing.
            r = [float(x) for x in a['/Rect']]
            empty = StreamObject()
            empty.update({NameObject('/Type'): NameObject('/XObject'), NameObject('/Subtype'): NameObject('/Form'),
                          NameObject('/BBox'): ArrayObject([FloatObject(0), FloatObject(0), FloatObject(abs(r[2]-r[0])), FloatObject(abs(r[3]-r[1]))])})
            empty.set_data(b'')
            a[NameObject('/AP')] = DictionaryObject({NameObject('/N'): writer._add_object(empty)})
            mk = a.get('/MK')
            if mk is not None:
                mk = mk.get_object()
                for k in ('/I', '/RI', '/IX', '/CA'):
                    if k in mk: del mk[k]
        elif t == '/Btn':
            stats['check'] += 1
            f[NameObject('/V')] = NameObject('/Off')
            a[NameObject('/AS')] = NameObject('/Off')
    page[NameObject('/Annots')] = keep

af = writer._root_object['/AcroForm']
for k in ('/NeedAppearances', '/XFA', '/CO'):
    if k in af: del af[k]
af[NameObject('/DA')] = TextStringObject('/Helv 0 Tf 0 g')
for k in ('/OpenAction', '/Names', '/Metadata', '/PieceInfo'):
    if k in writer._root_object: del writer._root_object[k]
writer._info = None
writer.add_metadata({'/Title': 'Autorización de Solicitud Único de Carnés Permanentes y Permisos Temporales', '/Producer': 'SGA'})
import io
buf = io.BytesIO(); writer.write(buf); buf.seek(0)
# Second pass: cloning only copies objects reachable from the catalog, which
# drops the orphaned ID-card photos / logos that the first pass detached.
final = PdfWriter(clone_from=PdfReader(buf))
final.compress_identical_objects()
with open(out, 'wb') as fh:
    final.write(fh)
print(stats)

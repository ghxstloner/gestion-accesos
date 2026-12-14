import {
  PDFButton,
  PDFDocument,
  PDFFont,
  PDFImage,
  PDFPage,
  StandardFonts,
  TextAlignment,
  layoutMultilineText,
  layoutSinglelineText,
} from 'pdf-lib';
import {
  FIELD,
  type OfficialFormImage,
  type OfficialFormInstance,
  type OfficialFormPlan,
} from '../domain/official-form.mapping';

interface ImageSlot {
  page: PDFPage;
  x: number;
  y: number;
  width: number;
  height: number;
  image: OfficialFormImage;
}

/** Padding (pt) between an image box border and the drawn image. */
const IMAGE_PADDING = 3;
/** Largest font sizes (pt), matching the filled reference forms. */
const MAX_FONT_SIZE = 12;
const MAX_MULTILINE_FONT_SIZE = 11;
/** Annex markers are centered in their boxes, as on the paper form. */
const CENTERED_FIELDS = new Set<string>([
  FIELD.annexPersons,
  FIELD.annexVehicles,
  FIELD.annexEquipment,
]);
/** Person rows: the template mixes alignments between rows; center them all. */
const CENTERED_FIELD_PATTERN = /^(Nombre del Solicitante|No de ID Personal)/;

/**
 * Replaces characters the WinAnsi-encoded standard font cannot render
 * (pdf-lib throws on them) with their unaccented form, or `?` as last resort.
 * Spanish accents, ñ, ü, ¿, ¡, € and – are all supported natively.
 */
export function toFontSafeText(text: string, font: PDFFont): string {
  const supported = new Set(font.getCharacterSet());
  let out = '';
  for (const ch of text.normalize('NFC')) {
    if (ch === '\n' || supported.has(ch.codePointAt(0) ?? -1)) {
      out += ch;
      continue;
    }
    const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
    out += [...base].every((c) => supported.has(c.codePointAt(0) ?? -1))
      ? base
      : '?';
  }
  return out;
}

function findWidgetPage(
  doc: PDFDocument,
  widgetDict: unknown,
  pageRef: unknown,
): PDFPage | undefined {
  const pages = doc.getPages();
  const byRef = pages.find((p) => pageRef !== undefined && p.ref === pageRef);
  if (byRef) return byRef;
  return pages.find((p) => {
    const annots = p.node.Annots();
    if (!annots) return false;
    for (let i = 0; i < annots.size(); i++) {
      if (doc.context.lookup(annots.get(i)) === widgetDict) return true;
    }
    return false;
  });
}

/**
 * Loads one copy of the template, fills it with an instance's values and
 * flattens it, so the result looks exactly like the paper form.
 * `flatten: false` stops right after the values are set (used by tests).
 */
export async function fillOfficialFormInstance(
  templateBytes: Uint8Array,
  instance: OfficialFormInstance,
  options: { flatten?: boolean } = {},
): Promise<PDFDocument> {
  const doc = await PDFDocument.load(templateBytes);
  // Bold Helvetica is the closest standard font to the Arial Black used by
  // the original form fields.
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const form = doc.getForm();

  for (const [name, value] of Object.entries(instance.text)) {
    if (!value) continue;
    const field = form.getTextField(name);
    const text = toFontSafeText(value, font);
    if (CENTERED_FIELDS.has(name) || CENTERED_FIELD_PATTERN.test(name)) {
      field.setAlignment(TextAlignment.Center);
    }
    field.setText(text);
    // Fields are "auto size" (0 Tf): fit the text in each widget but cap the
    // size so short values look like the typed paper form, not a banner.
    const multiline = field.isMultiline();
    for (const widget of field.acroField.getWidgets()) {
      const { width, height } = widget.getRectangle();
      const bounds = { x: 1, y: 1, width: width - 2, height: height - 2 };
      const fitted = multiline
        ? layoutMultilineText(text, {
            alignment: field.getAlignment(),
            fontSize: undefined,
            font,
            bounds,
          }).fontSize
        : layoutSinglelineText(text, {
            alignment: field.getAlignment(),
            fontSize: undefined,
            font,
            bounds,
          }).fontSize;
      const size = Math.min(
        fitted,
        multiline ? MAX_MULTILINE_FONT_SIZE : MAX_FONT_SIZE,
      );
      widget.setDefaultAppearance(`/Helv ${size.toFixed(2)} Tf 0 g`);
    }
  }
  for (const name of instance.checks) {
    form.getCheckBox(name).check();
  }
  if (options.flatten === false) return doc;

  // Image boxes are push buttons with empty appearances: remember where their
  // widgets are, remove them, and draw the images on the flattened page.
  const slots: ImageSlot[] = [];
  for (const field of form.getFields()) {
    if (!(field instanceof PDFButton)) continue;
    const image = instance.images[field.getName()];
    if (image) {
      for (const widget of field.acroField.getWidgets()) {
        const page = findWidgetPage(doc, widget.dict, widget.P());
        if (!page) continue;
        const rect = widget.getRectangle();
        slots.push({ page, ...rect, image });
      }
    }
    form.removeField(field);
  }

  form.updateFieldAppearances(font);
  form.flatten({ updateFieldAppearances: false });

  const embedded = new Map<OfficialFormImage, PDFImage | null>();
  for (const slot of slots) {
    if (!embedded.has(slot.image)) {
      embedded.set(slot.image, await embedImage(doc, slot.image));
    }
    const img = embedded.get(slot.image);
    if (!img) continue;
    const boxW = slot.width - IMAGE_PADDING * 2;
    const boxH = slot.height - IMAGE_PADDING * 2;
    const scale = Math.min(boxW / img.width, boxH / img.height);
    const width = img.width * scale;
    const height = img.height * scale;
    slot.page.drawImage(img, {
      x: slot.x + IMAGE_PADDING + (boxW - width) / 2,
      y: slot.y + IMAGE_PADDING + (boxH - height) / 2,
      width,
      height,
    });
  }

  return doc;
}

async function embedImage(
  doc: PDFDocument,
  image: OfficialFormImage,
): Promise<PDFImage | null> {
  try {
    return image.format === 'png'
      ? await doc.embedPng(image.bytes)
      : await doc.embedJpg(image.bytes);
  } catch {
    // Corrupt / unsupported image: leave the box empty rather than fail.
    return null;
  }
}

/**
 * Renders a fill plan against the official template and returns the PDF.
 */
export async function renderOfficialFormPdf(
  templateBytes: Uint8Array,
  plan: OfficialFormPlan,
  meta: { title?: string } = {},
): Promise<Uint8Array> {
  const output = await PDFDocument.create();
  const filled = new Map<number, PDFDocument>();
  for (const { instance } of plan.pages) {
    if (!filled.has(instance)) {
      filled.set(
        instance,
        await fillOfficialFormInstance(templateBytes, plan.instances[instance]),
      );
    }
  }

  // Copy each instance's pages once, then add them in plan order.
  const copied = new Map<string, PDFPage>();
  for (const [instance, doc] of filled) {
    const indexes = [
      ...new Set(
        plan.pages.filter((p) => p.instance === instance).map((p) => p.page),
      ),
    ];
    const pages = await output.copyPages(doc, indexes);
    indexes.forEach((index, i) => copied.set(`${instance}:${index}`, pages[i]));
  }
  for (const pick of plan.pages) {
    output.addPage(copied.get(`${pick.instance}:${pick.page}`));
  }

  output.setTitle(
    meta.title ??
      'Autorización de Solicitud Único de Carnés Permanentes y Permisos Temporales',
  );
  output.setProducer('SGA — Sistema de Gestión de Accesos');
  output.setCreator('SGA — Sistema de Gestión de Accesos');
  return output.save();
}

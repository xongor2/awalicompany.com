import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { jsPDF } from 'jspdf';
import type { Invitation } from '../../DataBase/models.ts';

const navy = [15, 76, 129] as const;
const slate = [82, 96, 115] as const;
const body = [35, 42, 52] as const;
const border = [207, 219, 231] as const;
const pale = [234, 243, 250] as const;

export async function createInvitationPdf(invitation: Invitation, branding: { signature: Buffer; stamp: Buffer }): Promise<Buffer> {
  const logo = await readFile(path.join(process.cwd(), 'FrontEnd', 'public', 'images', 'avatars', 'Logo-light.png'));
  const { signature, stamp } = branding;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const margin = 15, right = 195, width = right - margin;
  const logoSize = doc.getImageProperties(logo);
  const logoHeight = 56 * logoSize.height / logoSize.width;
  let y = margin;

  const font = (size: number, style: 'normal' | 'bold' | 'italic', color: readonly [number, number, number] = body) => {
    doc.setFontSize(size);
    doc.setFont('helvetica', style);
    doc.setTextColor(...color);
  };

  function header() {
    y = margin;
    doc.addImage(logo, 'PNG', margin, y, 56, logoHeight, 'company-logo');
    font(9, 'normal', navy);
    doc.text(['Mogadishu, Somalia', '+252 61 3295050', 'info@awalicompany.com'], right, y + 4, { align: 'right', lineHeightFactor: 1.45 });
    font(9, 'italic', slate);
    doc.text('Consulting • Health • Education • Real Estate • Import & Export • Shopping', margin, y + logoHeight + 4);
    y += logoHeight + 9;
    doc.setFillColor(...navy);
    doc.rect(margin, y, width, 13, 'F');
    font(14, 'bold', [255, 255, 255]);
    doc.text('INVITATION LETTER', margin + 4, y + 8.5);
    doc.setFontSize(9);
    doc.text(invitation.invitationNumber, right - 4, y + 8.5, { align: 'right' });
    y += 24;
  }

  function ensureSpace(height: number) {
    if (y + height > 277) {
      doc.addPage();
      header();
    }
  }

  function paragraph(text: string, bold = false, after = 3) {
    font(10.5, bold ? 'bold' : 'normal');
    const lines: string[] = doc.splitTextToSize(text, width);
    const lineHeight = 5.075;
    ensureSpace(lines.length * lineHeight + after);
    font(10.5, bold ? 'bold' : 'normal');
    doc.text(lines, margin, y, { lineHeightFactor: 1.37 });
    y += lines.length * lineHeight + after;
  }

  const columnWidths = [12, 84, 43, 41];
  function tableHeader() {
    ensureSpace(18);
    doc.setFillColor(...navy);
    doc.rect(margin, y, width, 8, 'F');
    font(9.5, 'bold', [255, 255, 255]);
    let x = margin;
    ['S#', 'Name', 'Passport No', 'Nationality'].forEach((label, index) => {
      doc.text(label, x + 3, y + 5.4);
      x += columnWidths[index];
    });
    y += 8;
  }

  header();
  paragraph(`Ku: ${invitation.recipientSomali}`, true, 3);
  font(10.5, 'bold');
  doc.text('Ujeeddo: Casuumaad Rasmi Ah', margin, y);
  const formattedDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${invitation.letterDate}T00:00:00Z`));
  doc.text(`Tr: ${formattedDate}`, right, y, { align: 'right' });
  y += 9;

  const multiple = invitation.guests.length > 1;
  paragraph(multiple
    ? 'Warqaddan waxay caddayn rasmi ah u tahay in shakhsiyaadka hoos ku xusan ay yihiin marti ay si rasmi ah ugu casuuntay shirkadda AW Ali Company inay yimaadaan Soomaaliya.'
    : 'Warqaddan waxay caddayn rasmi ah u tahay in shaqsiga hoos ku xusan uu yahay marti ay si rasmi ah ugu casuuntay shirkadda AW Ali Company inuu yimaado Soomaaliya.');
  paragraph('AW Ali Company waa shirkad ka shaqeysa la-talinta, caafimaadka, waxbarashada, guryaha iyo ganacsiga.');
  y += 1;
  font(9.5, 'bold', navy);
  const guestRows = invitation.guests.map((guest, index) => {
    const cells = [String(index + 1), guest.name, guest.passportNumber, guest.nationality]
      .map((value, i) => doc.splitTextToSize(value, columnWidths[i] - 6) as string[]);
    return { cells, height: Math.max(10, Math.max(...cells.map(lines => lines.length)) * 4.3 + 5) };
  });
  ensureSpace(8 + guestRows[0].height);
  tableHeader();
  guestRows.forEach(row => {
    if (y + row.height > 277) {
      doc.addPage();
      header();
      tableHeader();
    }
    doc.setFillColor(...pale);
    doc.setDrawColor(...border);
    doc.setLineWidth(0.25);
    doc.rect(margin, y, width, row.height, 'FD');
    font(9.5, 'bold', navy);
    let x = margin;
    row.cells.forEach((lines, index) => {
      if (index) doc.line(x, y, x, y + row.height);
      doc.text(lines, x + 3, y + 5.8, { lineHeightFactor: 1.28 });
      x += columnWidths[index];
    });
    y += row.height;
  });
  y += 7;
  paragraph(multiple
    ? "Shirkaddu waxay diyaar u tahay inay martida ka caawiso hoyga iyo isku dubbaridka dhaqdhaqaaqyada inta ay joogaan Muqdisho. Waxaan si xushmad leh uga codsanaynaa hay'adda socdaalka inay fududeyso gelitaankooda iyo helitaanka fiisayaasha dal ku galka."
    : "Shirkaddu waxay diyaar u tahay inay martida ka caawiso hoyga iyo isku dubbaridka dhaqdhaqaaqyada inta uu joogo Muqdisho. Waxaan si xushmad leh uga codsanaynaa hay'adda socdaalka inay fududeyso gelitaankiisa iyo helitaanka fiisaha dal ku galka.");
  paragraph('Mahadsanidiin.', false, 5);

  ensureSpace(33);
  doc.setDrawColor(...navy);
  doc.setLineWidth(0.5);
  doc.line(margin, y, right, y);
  y += 8;
  paragraph(`To: ${invitation.recipientEnglish}`, true, 1);
  paragraph('Subject: Official Invitation Letter', true, 3);
  paragraph(multiple
    ? 'This letter serves as official confirmation that the persons mentioned above have been invited by AW Ali Company to visit Somalia.'
    : 'This letter serves as official confirmation that the person mentioned above has been invited by AW Ali Company to visit Somalia.');
  paragraph('AW Ali Company provides consulting, health, education, real estate and commercial services.');
  paragraph(multiple
    ? "Our company is prepared to assist the guests with accommodation and coordination of activities during their stay in Mogadishu. We respectfully request that the immigration authorities facilitate the visitors' entry and visa arrangements."
    : "Our company is prepared to assist the guest with accommodation and coordination of activities during the stay in Mogadishu. We respectfully request that the immigration authorities facilitate the visitor's entry and visa arrangements.");

  font(10, 'bold', navy);
  const signerLines: string[] = doc.splitTextToSize(invitation.signedBy, 52);
  ensureSpace(45 + signerLines.length * 4.5);
  font(10.5, 'normal');
  doc.text('Yours sincerely,', margin, y);
  y += 4;
  const signatureSize = doc.getImageProperties(signature);
  const signatureHeight = 36 * signatureSize.height / signatureSize.width;
  doc.addImage(signature, 'PNG', margin, y, 36, signatureHeight);
  doc.addImage(stamp, 'PNG', margin + 57, y - 1, 31, 31);
  y += signatureHeight + 4;
  font(10, 'bold', navy);
  doc.text(signerLines, margin, y, { lineHeightFactor: 1.25 });
  y += signerLines.length * 4.5 + 0.5;
  font(10, 'normal');
  doc.text('CEO and Co-Founder', margin, y);

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setDrawColor(...border);
    doc.setLineWidth(0.25);
    doc.line(margin, 285, right, 285);
    font(7.5, 'normal', navy);
    doc.text('AW ALI COMPANY  |  +252 61 3295050  |  info@awalicompany.com  |  awalicompany.com', margin, 290);
    doc.text(`Page ${page} of ${pages}`, right, 290, { align: 'right' });
  }
  doc.setProperties({ title: `Invitation Letter ${invitation.invitationNumber}`, author: 'AW Ali Company' });
  return Buffer.from(doc.output('arraybuffer'));
}

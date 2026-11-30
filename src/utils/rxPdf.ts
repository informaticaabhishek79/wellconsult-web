import { api } from '../api';

/* Builds the patient-ready prescription PDF in the browser:
   doctor name, qualification, registration number and council, signature,
   and a QR code that opens Deemona's public check of the prescription. */

const KIND: Record<string, string> = { medicine: 'Medicines', therapy: 'Therapies', diet: 'Diet', exercise: 'Exercise / practice', advice: 'Advice', test: 'Investigations' };
const SYS: Record<string, string> = { allopathy: 'Allopathy', ayurveda: 'Ayurveda', unani: 'Unani', homeopathy: 'Homoeopathy', yoga: 'Yoga Therapy', naturopathy: 'Naturopathy' };

export const verifyUrl = (code: string) => `${window.location.origin}/?verify=${encodeURIComponent(code)}`;

export async function downloadPrescriptionPdf(id: string) {
  const [{ jsPDF }, QR, res] = await Promise.all([import('jspdf'), import('qrcode'), api.get(`/prescriptions/${id}`, { params: { render: 1 } })]);
  const rx = res.data.data;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16;
  let y = 0;

  // Header band
  doc.setFillColor(15, 76, 129); doc.rect(0, 0, W, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(rx.doctor_name || 'Doctor', M, 13);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  const qual = [rx.degree, rx.specialization].filter(Boolean).join(' · ');
  if (qual) doc.text(qual, M, 19);
  doc.text(`Reg. No. ${rx.reg_number || '—'}${rx.reg_body ? ` · ${rx.reg_body}` : ''}`, M, 24.5);
  doc.text(rx.clinic_address || `Online consultation via Deemona Doctors${rx.doctor_city ? ` · ${rx.doctor_city}` : ''}`, M, 30, { maxWidth: 120 });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(SYS[rx.medical_system] || rx.medical_system || '', W - M, 13, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
  doc.text(new Date(rx.issued_at).toLocaleString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' }), W - M, 19, { align: 'right' });
  if (rx.verify_code) doc.text(`Rx code ${rx.verify_code}`, W - M, 24.5, { align: 'right' });

  // Patient
  y = 44; doc.setTextColor(17, 26, 53);
  const dob = rx.patient_dob ? new Date(rx.patient_dob) : null;
  const age = dob ? Math.floor((Date.now() - dob.getTime()) / 31557600000) : null;
  doc.setFillColor(244, 246, 250); doc.roundedRect(M, y - 6, W - 2 * M, 12, 2, 2, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(`Patient: ${rx.patient_name || ''}`, M + 4, y + 1.5);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  doc.text([age != null ? `${age} years` : null, rx.patient_gender].filter(Boolean).join(' · '), W - M - 4, y + 1.5, { align: 'right' });
  y += 14;
  if (rx.diagnosis) {
    doc.setFont('helvetica', 'bold'); doc.text(rx.medical_system === 'yoga' || rx.medical_system === 'naturopathy' ? 'Assessment' : 'Diagnosis', M, y);
    doc.setFont('helvetica', 'normal'); const l = doc.splitTextToSize(rx.diagnosis, W - 2 * M - 26); doc.text(l, M + 26, y); y += 5 * l.length + 3;
  }

  // Items grouped by kind
  doc.setFont('times', 'bolditalic'); doc.setFontSize(22); doc.setTextColor(15, 76, 129); doc.text('Rx', M, y + 4); y += 10;
  const groups: Record<string, any[]> = {};
  for (const it of rx.items || []) (groups[it.kind || 'medicine'] ||= []).push(it);
  let n = 0;
  for (const [k, items] of Object.entries(groups)) {
    if (y > 250) { doc.addPage(); y = 20; }
    doc.setTextColor(91, 101, 130); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.text((KIND[k] || k).toUpperCase(), M, y); y += 5;
    for (const it of items) {
      if (y > 262) { doc.addPage(); y = 20; }
      n++;
      const extra = it.extra && typeof it.extra === 'object' ? Object.values(it.extra).filter(Boolean).join(' · ') : '';
      doc.setTextColor(17, 26, 53); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
      doc.text(`${n}. ${it.medicine_name}`, M + 2, y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(60, 70, 95);
      const line = [it.dosage, it.frequency, it.duration_days ? `${it.duration_days} days` : null, extra].filter(Boolean).join('  ·  ');
      let h = 0;
      if (line) { const l = doc.splitTextToSize(line, W - 2 * M - 8); doc.text(l, M + 7, y + 4.5); h += 4.5 * l.length; }
      if (it.instructions) { doc.setFont('helvetica', 'italic'); const l = doc.splitTextToSize(it.instructions, W - 2 * M - 8); doc.text(l, M + 7, y + 4.5 + h); h += 4.5 * l.length; }
      y += 8 + h;
    }
    y += 2;
  }
  if (rx.advice || rx.notes) {
    if (y > 245) { doc.addPage(); y = 20; }
    doc.setTextColor(17, 26, 53); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('Advice', M, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); const l = doc.splitTextToSize(rx.advice || rx.notes, W - 2 * M); doc.text(l, M, y); y += 4.5 * l.length + 3;
  }
  if (rx.follow_up_date) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
    doc.text(`Follow-up: ${new Date(rx.follow_up_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`, M, y); y += 6;
  }

  // Signature + QR footer
  const fy = Math.max(y + 6, 236);
  if (fy > 262) doc.addPage();
  const by = fy > 262 ? 236 : fy;
  if (rx.verify_code) {
    const qr = await QR.toDataURL(verifyUrl(rx.verify_code), { margin: 1, width: 240, errorCorrectionLevel: 'M' });
    doc.addImage(qr, 'PNG', M, by, 30, 30);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(91, 101, 130);
    doc.text(['Scan to verify this prescription', 'on Deemona Doctors', `Code ${rx.verify_code}`], M + 33, by + 8);
  }
  if (rx.signature_data_url) {
    try { doc.addImage(rx.signature_data_url, rx.signature_data_url.includes('image/png') ? 'PNG' : 'JPEG', W - M - 50, by + 2, 50, 18); } catch { /* unreadable image: name below still printed */ }
  }
  doc.setDrawColor(200, 205, 215); doc.line(W - M - 55, by + 22, W - M, by + 22);
  doc.setTextColor(17, 26, 53); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.text(rx.doctor_name || '', W - M, by + 27, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(`Reg. No. ${rx.reg_number || '—'}`, W - M, by + 31.5, { align: 'right' });

  doc.setFontSize(7.5); doc.setTextColor(130, 138, 160);
  doc.text('Issued through a teleconsultation on Deemona Doctors in line with the Telemedicine Practice Guidelines. Not valid for Schedule X / narcotic drugs.', W / 2, 290, { align: 'center', maxWidth: W - 2 * M });

  const name = `Prescription-${(rx.patient_name || 'patient').replace(/\s+/g, '-')}-${new Date(rx.issued_at).toISOString().slice(0, 10)}.pdf`;
  doc.save(name);
}

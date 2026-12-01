import { useState, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { FolderHeart, Sparkles, Lock, ScanLine, FlaskConical, FileText, Eye, Trash2, Check, CheckCircle2, Search, X, Plus, RefreshCw, UploadCloud, Loader2, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import StockPhoto, { PHOTOS } from '../components/StockPhoto';

// ── Diagnostic Tests (Imaging & Radiology) ──────────────────────────────────
const DIAGNOSTIC_TESTS = [
  // X-Ray
  'X-Ray Chest','X-Ray Spine (Cervical)','X-Ray Spine (Lumbar)','X-Ray Spine (Thoracic)',
  'X-Ray Knee','X-Ray Hip','X-Ray Shoulder','X-Ray Wrist','X-Ray Ankle','X-Ray Foot',
  'X-Ray Hand','X-Ray Elbow','X-Ray Pelvis','X-Ray Skull','X-Ray Abdomen',
  'X-Ray Ribs','X-Ray Clavicle','X-Ray Sacrum','X-Ray Facial Bones','X-Ray Sinuses',
  // CT Scan
  'CT Scan Brain','CT Scan Chest','CT Scan Abdomen','CT Scan Pelvis','CT Scan Spine',
  'CT Scan Neck','CT Scan Angiography','CT Scan KUB','CT Scan PNS','CT Scan Orbit',
  'CT Scan Thorax','CT Scan Whole Body','CT Scan Coronary Angiography','CT Scan Temporal Bone',
  // MRI
  'MRI Brain','MRI Spine (Cervical)','MRI Spine (Lumbar)','MRI Spine (Thoracic)',
  'MRI Knee','MRI Shoulder','MRI Hip','MRI Wrist','MRI Ankle','MRI Abdomen',
  'MRI Pelvis','MRI Cardiac','MRI Angiography (Brain)','MRI Angiography (Peripheral)',
  'MRI Breast','MRI Liver','MRI MRCP','MRI Orbit','MRI Fistulogram',
  // Ultrasound
  'USG Abdomen','USG Pelvis','USG Whole Abdomen','USG Neck','USG Thyroid',
  'USG Breast','USG Scrotum','USG Doppler (Carotid)','USG Doppler (Peripheral)',
  'USG Doppler (Venous)','USG Doppler (Renal)','USG KUB','USG Obstetric (OB)',
  'USG Guided FNAC','USG Transvaginal','USG Echocardiography',
  // Nuclear Medicine & Others
  'PET Scan','PET CT Scan','Bone Scan','DEXA Scan (Bone Density)',
  'Mammography','OPG (Dental X-Ray)','Fluoroscopy','Barium Swallow',
  'Barium Meal','Barium Enema','Hysterosalpingography (HSG)',
  'Angiography (Cardiac)','Angiography (Peripheral)','Myelography',
  // Endoscopy
  'Upper GI Endoscopy','Colonoscopy','Sigmoidoscopy','Bronchoscopy',
  'Cystoscopy','Laparoscopy','Hysteroscopy','Arthroscopy','ERCP',
  // Cardiac
  'ECG / EKG','Echocardiogram','Stress Test (TMT)','Holter Monitor',
  'Ambulatory BP Monitor','Tilt Table Test','Cardiac Catheterization',
  // Pulmonary
  'Pulmonary Function Test (PFT)','Spirometry','Sleep Study (Polysomnography)',
  'Bronchoscopy Report','DLCO Test',
  // Neurological
  'EEG (Electroencephalogram)','EMG / NCV','Nerve Conduction Study',
  'Evoked Potentials','Lumbar Puncture Report',
  // Others
  'FNAC Report','Biopsy Report','Cytology Report','Bone Marrow Biopsy',
  'Skin Biopsy','Renal Biopsy','Liver Biopsy',
].sort();

// ── Pathological / Lab Tests ─────────────────────────────────────────────────
const PATHOLOGICAL_TESTS = [
  // Complete Blood Count
  'CBC (Complete Blood Count)','Hemoglobin','WBC Count','Platelet Count',
  'ESR (Erythrocyte Sedimentation Rate)','Peripheral Blood Smear','Reticulocyte Count',
  'Blood Group & Rh Factor','Coagulation Profile (PT/INR/APTT)',
  // Blood Chemistry
  'Blood Glucose (Fasting)','Blood Glucose (Post Prandial)','HbA1c (Glycosylated Hemoglobin)',
  'Random Blood Glucose','Glucose Tolerance Test (GTT)',
  // Lipid Profile
  'Lipid Profile','Total Cholesterol','HDL Cholesterol','LDL Cholesterol',
  'Triglycerides','VLDL Cholesterol',
  // Liver Function
  'Liver Function Test (LFT)','SGOT (AST)','SGPT (ALT)','Alkaline Phosphatase',
  'Bilirubin (Total & Direct)','GGT','Albumin','Total Protein',
  // Kidney Function
  'Kidney Function Test (KFT)','Blood Urea Nitrogen (BUN)','Serum Creatinine',
  'Uric Acid','Electrolytes (Na/K/Cl)','eGFR','24 Hour Urine Protein',
  // Thyroid
  'Thyroid Profile (T3/T4/TSH)','TSH','Free T3','Free T4','Anti-TPO Antibodies',
  'Anti-Thyroglobulin Antibodies','Thyroglobulin',
  // Hormones
  'Testosterone','FSH','LH','Prolactin','Estradiol','Progesterone',
  'DHEA-S','Cortisol','Insulin','C-Peptide','ACTH','Growth Hormone',
  'AMH (Anti-Müllerian Hormone)','Beta HCG (Pregnancy Test)',
  // Cardiac Markers
  'Troponin I','Troponin T','CK-MB','LDH','BNP / NT-proBNP',
  'Homocysteine','hs-CRP (High Sensitivity CRP)',
  // Vitamins & Minerals
  'Vitamin D (25-OH)','Vitamin B12','Folic Acid','Iron Studies (Serum Iron/TIBC/Ferritin)',
  'Calcium','Phosphorus','Magnesium','Zinc','Copper','Selenium',
  // Immunology & Inflammation
  'CRP (C-Reactive Protein)','ANA (Antinuclear Antibody)','Anti-dsDNA',
  'ANCA','RF (Rheumatoid Factor)','Anti-CCP','Complement C3/C4',
  'Immunoglobulin (IgG/IgA/IgM)','Coombs Test',
  // Infectious Disease
  'HIV Test (ELISA/Western Blot)','HBsAg (Hepatitis B)','Anti-HCV (Hepatitis C)',
  'VDRL/RPR (Syphilis)','Dengue NS1 Antigen','Dengue IgM/IgG',
  'Malaria Antigen (RDT)','Malaria Smear','Typhoid Test (Widal/Typhi Dot)',
  'COVID-19 RT-PCR','COVID-19 Antigen','COVID-19 Antibody',
  'Leptospira IgM','Scrub Typhus IgM','H. Pylori Antigen (Stool)',
  'H. Pylori Antibody (Blood)','CMV IgG/IgM','EBV (Mono Spot)',
  // Cancer Markers
  'PSA (Prostate Specific Antigen)','CA 125','CA 19-9','CA 15-3',
  'CEA (Carcinoembryonic Antigen)','AFP (Alpha Fetoprotein)','Beta-2 Microglobulin',
  'LDH (Tumor Marker)','HCG (Tumor Marker)',
  // Urine Tests
  'Urine Routine & Microscopy','Urine Culture & Sensitivity',
  '24 Hour Urine Creatinine','Urine Microalbumin','Urine Pregnancy Test',
  'Urine Protein Creatinine Ratio','Drug Screen (Urine)',
  // Stool Tests
  'Stool Routine & Microscopy','Stool Culture','Stool Occult Blood',
  'Stool Calprotectin','H. Pylori Stool Antigen',
  // Microbiology
  'Blood Culture & Sensitivity','Sputum Culture','Throat Swab Culture',
  'Wound Swab Culture','CSF Culture','Fungal Culture','TB Culture',
  'AFB Smear (TB)','GeneXpert (TB)','CBNAAT',
  // Genetics & Special
  'Karyotyping','HLA B27','HLA Typing','G6PD Deficiency',
  'Sickle Cell Test','Thalassemia Screening','BRCA 1/2 Gene Test',
  'Pharmacogenomics Panel',
  // Allergy
  'Total IgE','Specific Allergen Panel','Food Allergy Panel',
  'Inhalant Allergy Panel','RAST Test',
  // Others
  'Semen Analysis','Sperm DNA Fragmentation','TORCH Panel',
  'Blood Alcohol Level','Lead Level','Heavy Metal Panel',
].sort();

const CATEGORIES = [
  { id: 'diagnostic', label: 'Diagnostic / Imaging Reports', icon: '🔬', color: '#2563EB', tests: DIAGNOSTIC_TESTS },
  { id: 'pathological', label: 'Pathological / Lab Reports', icon: '🧪', color: '#7C3AED', tests: PATHOLOGICAL_TESTS },
];

const PAGE_SIZE = 20;

export default function MedicalRecordsPage({ onNav }: { onNav?: (p: string) => void } = {}) {
  const qc = useQueryClient();
  const [activeCategory, setActiveCategory] = useState<'diagnostic'|'pathological'>('diagnostic');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [uploading, setUploading] = useState<string | null>(null);
  const [customTest, setCustomTest] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingTest, setPendingTest] = useState<string>('');

  const { data: records, isLoading } = useQuery({
    queryKey: ['medical-records'],
    queryFn: async () => {
      const { data } = await api.get('/patients/me/records');
      return data.data as any[] || [];
    },
  });

  const cat = CATEGORIES.find(c => c.id === activeCategory)!;
  const filtered = cat.tests.filter(t => !search || t.toLowerCase().includes(search.toLowerCase()));
  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  const getRecord = (testName: string) => records?.find((r: any) => r.test_name === testName);

  const handleUploadClick = (testName: string) => {
    setPendingTest(testName);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pendingTest) return;
    e.target.value = '';

    setUploading(pendingTest);
    try {
      const { data: urlData } = await api.post('/patients/me/records/upload-url', {
        test_name: pendingTest,
        category: activeCategory,
        file_name: file.name,
        content_type: file.type,
      });

      await fetch(urlData.data.upload_url, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });

      await api.post('/patients/me/records', {
        test_name: pendingTest,
        category: activeCategory,
        file_key: urlData.data.key,
        file_name: file.name,
        file_size: file.size,
        report_date: new Date().toISOString().split('T')[0],
      });

      qc.invalidateQueries({ queryKey: ['medical-records'] });
    } catch (err: any) {
      alert(err.response?.data?.error?.message || 'Upload failed. Please try again.');
    } finally {
      setUploading(null);
      setPendingTest('');
    }
  };

  const handleCustomUpload = () => {
    if (!customTest.trim()) return;
    setPendingTest(customTest.trim());
    setShowCustom(false);
    setCustomTest('');
    fileInputRef.current?.click();
  };

  const handleView = async (record: any) => {
    try {
      const { data } = await api.get(`/patients/me/records/${record.id}/view`);
      window.open(data.data.url, '_blank');
    } catch { alert('Could not load document.'); }
  };

  const handleDelete = async (record: any) => {
    if (!window.confirm(`Delete ${record.test_name} report?`)) return;
    try {
      await api.delete(`/patients/me/records/${record.id}`);
      qc.invalidateQueries({ queryKey: ['medical-records'] });
    } catch { alert('Delete failed.'); }
  };

  const diagCount = (records || []).filter((r: any) => r.category === 'diagnostic').length;
  const labCount = (records || []).filter((r: any) => r.category === 'pathological').length;
  const CAT_ICON: Record<string, any> = { diagnostic: ScanLine, pathological: FlaskConical };

  return (
    <div className="mr-page">
      <style>{MR_CSS}</style>
      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" style={{ display: 'none' }} onChange={handleFileChange}/>

      <section className="mr-hero">
        <div className="mr-hero-text">
          <span className="mr-eyebrow"><FolderHeart size={13} /> Your health records</span>
          <h1>Medical Records</h1>
          <p>Upload and manage your diagnostic and pathological reports — shared securely with your doctor.</p>
          <div className="mr-hero-stats">
            <div><b>{records ? records.length : '…'}</b><span>reports uploaded</span></div>
            <div><b>{records ? diagCount : '…'}</b><span>imaging & diagnostic</span></div>
            <div><b>{records ? labCount : '…'}</b><span>lab reports</span></div>
          </div>
          {onNav && <button className="mr-insights" onClick={() => onNav('/insights')}><Sparkles size={15} /> Analyse reports with Veda</button>}
        </div>
        <StockPhoto src={PHOTOS.earnings} w={900} alt="Doctor reviewing medical reports" className="mr-hero-photo" position="center 30%">
          <div className="mr-photo-chip"><Lock size={15} /> Encrypted & private</div>
        </StockPhoto>
      </section>

      {/* Uploaded records summary */}
      {records && records.length > 0 && (
        <section className="mr-card mr-recent">
          <div className="mr-card-head"><div><div className="mr-kicker">Recently uploaded</div><h2>Your reports</h2></div><span className="mr-count">{records.length}</span></div>
          <div className="mr-recent-list">
            {records.slice(0, 6).map((r: any) => { const Icon = CAT_ICON[r.category] || FileText; return (
              <div key={r.id} className={`mr-file ${r.category}`}>
                <span className="mr-file-icon"><Icon size={18} /></span>
                <div className="mr-file-text"><b>{r.test_name}</b><small>{r.file_name}{r.report_date ? ` · ${new Date(r.report_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</small></div>
                <button onClick={() => handleView(r)} aria-label="View" className="mr-icon-btn"><Eye size={15} /></button>
                <button onClick={() => handleDelete(r)} aria-label="Delete" className="mr-icon-btn danger"><Trash2 size={15} /></button>
              </div>); })}
          </div>
          {records.length > 6 && <div className="mr-more">+{records.length - 6} more in the lists below</div>}
        </section>
      )}

      {/* Category tabs */}
      <div className="mr-cats">
        {CATEGORIES.map(c => { const Icon = CAT_ICON[c.id]; const on = activeCategory === c.id; return (
          <button key={c.id} className={on ? 'on' : ''} style={{ ['--c' as any]: c.color }} onClick={() => { setActiveCategory(c.id as any); setSearch(''); setPage(0); }}>
            <span><Icon size={22} /></span>
            <div><b>{c.label}</b><small>{c.tests.length}+ tests · {(records || []).filter((r: any) => r.category === c.id).length} uploaded</small></div>
            {on && <Check size={18} className="mr-cat-check" />}
          </button>); })}
      </div>

      <section className="mr-card">
        {/* Search */}
        <div className="mr-search">
          <Search size={17} />
          <input placeholder={`Search ${cat.label.toLowerCase()}...`} value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
          {search && <button onClick={() => { setSearch(''); setPage(0); }} aria-label="Clear"><X size={15} /></button>}
        </div>
        <div className="mr-showing">Showing {paged.length} of {filtered.length} tests {search && `matching "${search}"`}</div>

        {/* Tests list */}
        <div className="mr-list">
          {paged.length === 0 ? (
            <div className="mr-empty">
              <span><Search size={22} /></span>
              <b>No tests found</b>
              <small>Add your test manually below</small>
              <button className="mr-btn-primary" onClick={() => { setShowCustom(true); setCustomTest(search); }}><Plus size={15} /> Add "{search}"</button>
            </div>
          ) : paged.map(test => {
            const record = getRecord(test);
            const isUploading = uploading === test;
            return (
              <div key={test} className={`mr-row ${record ? 'has' : ''}`} style={{ ['--c' as any]: cat.color }}>
                <span className="mr-row-dot">{record ? <CheckCircle2 size={17} /> : <FileText size={16} />}</span>
                <div className="mr-row-text">
                  <b>{test}</b>
                  {record && <small>{record.file_name} · {new Date(record.report_date).toLocaleDateString('en-IN')}</small>}
                </div>
                {record ? (
                  <div className="mr-row-actions">
                    <button className="mr-btn-soft" onClick={() => handleView(record)}><Eye size={14} /> View</button>
                    <button className="mr-btn-ghost" onClick={() => handleUploadClick(test)}><RefreshCw size={13} /> Replace</button>
                    <button className="mr-icon-btn danger" onClick={() => handleDelete(record)} aria-label="Delete"><Trash2 size={14} /></button>
                  </div>
                ) : (
                  <button className="mr-btn-upload" onClick={() => handleUploadClick(test)} disabled={isUploading}>
                    {isUploading ? <><Loader2 size={14} className="mr-spin" /> Uploading...</> : <><UploadCloud size={15} /> Upload</>}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mr-pages">
            <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}><ChevronLeft size={15} /> Prev</button>
            <span>Page {page + 1} of {totalPages}</span>
            <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>Next <ChevronRight size={15} /></button>
          </div>
        )}

        {/* Custom test upload */}
        {!showCustom ? (
          <button className="mr-custom-btn" onClick={() => setShowCustom(true)}><Plus size={16} /> Can't find your test? Upload with custom name</button>
        ) : (
          <div className="mr-custom">
            <input autoFocus placeholder="Enter test name (e.g. Special Blood Panel)..." value={customTest} onChange={e => setCustomTest(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleCustomUpload()} />
            <button className="mr-btn-primary" onClick={handleCustomUpload} disabled={!customTest.trim()}><UploadCloud size={15} /> Upload</button>
            <button className="mr-btn-ghost" onClick={() => { setShowCustom(false); setCustomTest(''); }}>Cancel</button>
          </div>
        )}
      </section>

      {/* Security note */}
      <div className="mr-note"><ShieldCheck size={17} /><span><b>Privacy:</b> Your reports are encrypted and stored securely on Cloudflare R2. Only you and doctors you consult with can access them. Accepted formats: PDF, JPG, PNG, WebP (max 10MB).</span></div>
    </div>
  );
}

const MR_CSS = `
.mr-page{max-width:1120px;margin:0 auto;padding:28px clamp(14px,3vw,32px) 48px;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.mr-page *{box-sizing:border-box}
.mr-insights{margin-top:16px;display:inline-flex;align-items:center;gap:8px;background:#fff;color:#5B3BEA;border:0;border-radius:12px;padding:10px 16px;font-weight:800;font-size:13.5px;cursor:pointer;box-shadow:0 10px 24px rgba(20,14,70,.18)}
.mr-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(260px,.8fr);border-radius:26px;overflow:hidden;background:linear-gradient(135deg,#7C3AED 0%,#5B3BEA 55%,#4F46E5 100%);color:#fff;box-shadow:0 20px 44px rgba(79,70,229,.22);margin-bottom:18px}
.mr-hero-text{padding:30px 32px}
.mr-eyebrow{display:inline-flex;align-items:center;gap:7px;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;font-weight:800;color:#E4DDFF;background:rgba(255,255,255,.14);padding:7px 12px;border-radius:999px}
.mr-hero h1{font-size:34px;letter-spacing:-.9px;margin:14px 0 6px;color:#fff;font-weight:850;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.mr-hero p{font-size:14.5px;line-height:1.6;color:#E4DDFF;margin:0 0 18px;max-width:460px}
.mr-hero-stats{display:flex;gap:10px;flex-wrap:wrap}
.mr-hero-stats div{background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:9px 14px}
.mr-hero-stats b{display:block;font-size:21px;color:#fff}.mr-hero-stats span{font-size:12px;color:#DDD6FE}
.mr-hero-photo{min-height:260px}
.mr-hero-photo:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(91,59,234,.55),rgba(91,59,234,0) 45%)}
.mr-photo-chip{position:absolute;z-index:2;left:16px;bottom:16px;display:flex;align-items:center;gap:8px;background:#fff;color:#4C1D95;font-size:12.5px;font-weight:700;padding:10px 13px;border-radius:14px;box-shadow:0 12px 26px rgba(20,14,70,.25)}
.mr-card{background:#fff;border:1px solid #ECE8F7;border-radius:24px;padding:20px;box-shadow:0 10px 28px rgba(40,30,110,.06)}
.mr-card-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
.mr-kicker{font-size:11px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;color:#7C3AED}
.mr-page h2{font-size:18px;margin:3px 0 0;color:#1B1446;font-family:Inter,ui-sans-serif,system-ui,sans-serif}
.mr-count{font-size:12.5px;font-weight:800;color:#6D28D9;background:#F3EEFF;padding:5px 11px;border-radius:999px}
.mr-recent{margin-bottom:18px}
.mr-recent-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:10px}
.mr-file{min-width:0;display:flex;align-items:center;gap:11px;padding:11px 12px;border-radius:16px;border:1px solid #EEE9FF;background:#FCFBFF}
.mr-file-icon{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex-shrink:0;background:#EFF6FF;color:#2563EB}
.mr-file.pathological .mr-file-icon{background:#F5F3FF;color:#7C3AED}
.mr-file-text{flex:1;min-width:0}
.mr-file-text b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mr-file-text small{display:block;font-size:11.5px;color:#8A87A8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mr-icon-btn{width:32px;height:32px;border-radius:10px;border:1px solid #E4DFF3;background:#fff;color:#5B5880;display:grid;place-items:center;cursor:pointer;flex-shrink:0}
.mr-icon-btn:hover{border-color:#B9A6F5;color:#5B21B6}
.mr-icon-btn.danger{border-color:#FECACA;background:#FEF2F2;color:#DC2626}
.mr-more{font-size:12.5px;color:#8A87A8;margin-top:10px}
.mr-cats{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px}
.mr-cats button{display:flex;align-items:center;gap:13px;text-align:left;padding:15px 16px;border-radius:20px;border:1.5px solid #ECE8F7;background:#fff;cursor:pointer;font-family:inherit;transition:.16s;position:relative}
.mr-cats button:hover{border-color:#CDBDF8}
.mr-cats button>span{width:46px;height:46px;border-radius:15px;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 10%,white);color:var(--c);flex-shrink:0}
.mr-cats button.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 5%,white);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 14%,transparent)}
.mr-cats b{display:block;font-size:14.5px;color:#1B1446}
.mr-cats small{display:block;font-size:12px;color:#8A87A8;margin-top:2px}
.mr-cat-check{margin-left:auto;color:var(--c);flex-shrink:0}
.mr-search{display:flex;align-items:center;gap:9px;border:1.5px solid #E6E1F4;background:#FCFBFF;border-radius:14px;padding:0 12px;color:#8A87A8}
.mr-search:focus-within{border-color:#8B5CF6;background:#fff;box-shadow:0 0 0 4px rgba(139,92,246,.13)}
.mr-search input{flex:1;border:0;outline:none;background:transparent;font:14px Inter,ui-sans-serif,system-ui;color:#1B1446;padding:12px 0}
.mr-search button{border:0;background:#F3EEFF;color:#6D28D9;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;cursor:pointer}
.mr-showing{font-size:12.5px;color:#8A87A8;margin:10px 2px}
.mr-list{display:flex;flex-direction:column;border:1px solid #F1EEF9;border-radius:16px;overflow:hidden}
.mr-row{display:flex;align-items:center;gap:12px;padding:11px 14px;border-top:1px solid #F1EEF9;transition:background .12s}
.mr-row:first-child{border-top:0}
.mr-row:hover{background:#FCFBFF}
.mr-row.has{background:color-mix(in srgb,var(--c) 4%,white)}
.mr-row-dot{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:#F7F5FC;color:#A3A0BD;flex-shrink:0}
.mr-row.has .mr-row-dot{background:color-mix(in srgb,var(--c) 12%,white);color:var(--c)}
.mr-row-text{flex:1;min-width:0}
.mr-row-text b{display:block;font-size:13.5px;font-weight:600;color:#1B1446}
.mr-row.has .mr-row-text b{color:var(--c);font-weight:700}
.mr-row-text small{display:block;font-size:11.5px;color:#8A87A8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mr-row-actions{display:flex;gap:6px;flex-shrink:0}
.mr-btn-soft{display:inline-flex;align-items:center;gap:5px;border:1px solid #E4DAFE;background:#F3EEFF;color:#5B21B6;font:700 12px Inter,ui-sans-serif,system-ui;padding:7px 11px;border-radius:10px;cursor:pointer}
.mr-btn-ghost{display:inline-flex;align-items:center;gap:5px;border:1px solid #E4DFF3;background:#fff;color:#4A4870;font:700 12px Inter,ui-sans-serif,system-ui;padding:7px 11px;border-radius:10px;cursor:pointer}
.mr-btn-upload{display:inline-flex;align-items:center;gap:6px;border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;font:700 12.5px Inter,ui-sans-serif,system-ui;padding:8px 14px;border-radius:10px;cursor:pointer;flex-shrink:0;white-space:nowrap;box-shadow:0 6px 14px rgba(91,59,234,.22)}
.mr-btn-upload:disabled{background:#E7E3F2;color:#8A87A8;box-shadow:none;cursor:not-allowed}
.mr-btn-primary{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;background:linear-gradient(120deg,#7C3AED,#4F46E5);color:#fff;font:800 13.5px Inter,ui-sans-serif,system-ui;padding:10px 16px;border-radius:12px;cursor:pointer;white-space:nowrap}
.mr-btn-primary:disabled{background:#E7E3F2;color:#A29FBD;cursor:not-allowed}
.mr-spin{animation:mrspin .8s linear infinite}@keyframes mrspin{to{transform:rotate(360deg)}}
.mr-empty{display:flex;flex-direction:column;align-items:center;gap:6px;padding:30px 12px;text-align:center}
.mr-empty>span{width:50px;height:50px;border-radius:16px;background:#F3EEFF;color:#7C3AED;display:grid;place-items:center;margin-bottom:4px}
.mr-empty b{font-size:15px}.mr-empty small{font-size:13px;color:#8A87A8;margin-bottom:8px}
.mr-pages{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:14px}
.mr-pages span{font-size:13px;color:#8A87A8}
.mr-pages button{display:inline-flex;align-items:center;gap:4px;border:1px solid #E4DFF3;background:#fff;color:#4A4870;font:700 13px Inter,ui-sans-serif,system-ui;padding:8px 13px;border-radius:10px;cursor:pointer}
.mr-pages button:disabled{opacity:.45;cursor:not-allowed}
.mr-custom-btn{width:100%;display:flex;align-items:center;justify-content:center;gap:7px;margin-top:14px;padding:12px;border-radius:14px;border:1.5px dashed #D3C8F2;background:#FCFBFF;color:#5B21B6;font:700 13.5px Inter,ui-sans-serif,system-ui;cursor:pointer}
.mr-custom-btn:hover{background:#F5F1FF}
.mr-custom{display:flex;gap:8px;margin-top:14px;padding:12px;border-radius:16px;border:1.5px solid #C9B8F8;background:#FCFBFF;flex-wrap:wrap}
.mr-custom input{flex:1;min-width:200px;border:1.5px solid #E6E1F4;border-radius:11px;padding:10px 12px;font:14px Inter,ui-sans-serif,system-ui;outline:none;color:#1B1446}
.mr-custom input:focus{border-color:#8B5CF6}
.mr-note{display:flex;gap:10px;align-items:flex-start;margin-top:16px;font-size:12.5px;line-height:1.6;color:#5B5880;background:#FAF8FF;border:1px solid #EEE9FF;border-radius:16px;padding:13px 15px}
.mr-note svg{flex-shrink:0;color:#7C3AED;margin-top:1px}.mr-note b{color:#1B1446}
@media(max-width:860px){.mr-hero{grid-template-columns:1fr}.mr-hero-photo{min-height:180px;order:-1}.mr-hero-photo:before{background:linear-gradient(0deg,rgba(91,59,234,.55),rgba(91,59,234,0) 55%)}.mr-cats{grid-template-columns:1fr}}
@media(max-width:600px){.mr-hero-text{padding:22px 18px}.mr-hero h1{font-size:27px}.mr-card{padding:15px 13px}.mr-row.has{flex-wrap:wrap}.mr-row.has .mr-row-text{flex-basis:calc(100% - 50px)}.mr-row-actions{margin-left:42px}.mr-row{padding:10px 11px;gap:10px}.mr-btn-upload{padding:8px 11px}.mr-recent-list{grid-template-columns:minmax(0,1fr)}}
`;

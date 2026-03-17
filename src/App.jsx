import { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import './index.css';

const CAKE_TYPES = ["Fresh Cream", "Butter Cream", "Fondant"];
const DECORATION_LEVELS = ["Basic", "Advance", "Premium"];
const FLAVORS = ["Vanilla", "Chocolate", "Pineapple", "Red Velvet", "Coffee", "Strawberry"];

function App() {
  const [bankInfo, setBankInfo] = useState([]);
  const [logoBase64, setLogoBase64] = useState(null);

  useEffect(() => {
    // Load Excel info.xlsx
    fetch('/info.xlsx')
      .then(res => res.arrayBuffer())
      .then(ab => {
        const wb = XLSX.read(ab, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(ws);
        
        let banks = [];
        data.forEach(row => {
          const keys = Object.keys(row);
          const bankKey = keys.find(k => k.toLowerCase().includes('bank'));
          const acctKey = keys.find(k => k.toLowerCase().includes('account'));
          if (bankKey && acctKey && row[bankKey] && row[acctKey]) {
            banks.push({ bank: row[bankKey], account: row[acctKey] });
          }
        });
        setBankInfo(banks);
      })
      .catch(err => console.error("Error loading info.xlsx:", err));

    // Load logo as base64 for jsPDF
    const toDataURL = url => fetch(url)
      .then(res => res.blob())
      .then(blob => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      }));

    toDataURL('/logo.png')
      .then(dataUrl => setLogoBase64(dataUrl))
      .catch(err => console.error("Error loading logo:", err));
  }, []);

  const generateOrderId = () => {
    const now = new Date();
    const dateStr = now.toISOString().split('T')[0].replace(/-/g, '');
    const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '');
    return `ORD-${dateStr}-${timeStr}`;
  };

  const [order, setOrder] = useState({
    customer: '',
    orderId: generateOrderId(),
    date: new Date().toISOString().split('T')[0],
    cakeType: CAKE_TYPES[0],
    decorationLevel: DECORATION_LEVELS[0],
    flavor: FLAVORS[0],
    weight: 1,
    pricePerLb: 1000,
  });

  const generateInvoice = () => {
    const doc = new jsPDF();
    const subtotal = order.weight * order.pricePerLb;
    
    // Header
    if (logoBase64) {
      try {
        doc.addImage(logoBase64, 'PNG', 105 - 25, 5, 50, 25);
      } catch(e) { console.error("Logo error", e); }
    }
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(111, 80, 63); // #6f503f
    doc.text("BAKES IN THE VALLEY", 105, 35, { align: "center" });
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(156, 127, 111); // #9c7f6f
    doc.text("Because every day deserves a treat", 105, 41, { align: "center" });
    
    // Line separator
    doc.setDrawColor(232, 223, 216); // #e8dfd8
    doc.line(20, 47, 190, 47);
    
    // Meta Info
    doc.setTextColor(0, 0, 0);
    doc.setFontSize(11);
    doc.text(`Customer Name: ${order.customer}`, 20, 60);
    doc.text(`Order ID: ${order.orderId}`, 20, 67);
    doc.text(`Date: ${order.date}`, 20, 74);
    
    // Table
    const desc = `${order.cakeType} - ${order.decorationLevel} - ${order.flavor} (${order.weight} lb)`;
    autoTable(doc, {
      startY: 85,
      head: [['Description', 'Qty', 'Unit Price (PKR)', 'Amount (PKR)']],
      body: [
        [desc, '1', subtotal.toLocaleString(), subtotal.toLocaleString()]
      ],
      theme: 'grid',
      headStyles: { fillColor: [246, 241, 237], textColor: [111, 80, 63], fontStyle: 'bold' },
      styles: { cellPadding: 5 }
    });
    
    let finalY = doc.lastAutoTable.finalY || 115;
    
    // Total calculation
    doc.setFont("helvetica", "bold");
    doc.text(`Total: PKR ${subtotal.toLocaleString()}`, 190, finalY + 10, { align: "right" });
    
    doc.setDrawColor(232, 223, 216);
    doc.line(20, finalY + 15, 190, finalY + 15);
    
    finalY += 25;
    
    // Payment Instructions
    if (bankInfo && bankInfo.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.text("Payment Instructions", 20, finalY);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      let lineY = finalY + 6;
      bankInfo.forEach(b => {
        doc.text(`${b.bank}: `, 20, lineY);
        doc.setFont("helvetica", "bold");
        doc.text(b.account, 20 + doc.getTextWidth(`${b.bank}: `), lineY);
        doc.setFont("helvetica", "normal");
        lineY += 6;
      });
      
      doc.text(`Please reference `, 20, lineY + 2);
      doc.setFont("helvetica", "bold");
      doc.text(order.orderId, 20 + doc.getTextWidth(`Please reference `), lineY + 2);
      doc.setFont("helvetica", "normal");
      doc.text(` in your transfer.`, 20 + doc.getTextWidth(`Please reference ` + order.orderId), lineY + 2);
      
      finalY = lineY + 20;
    }
    
    doc.setFontSize(10);
    doc.setTextColor(156, 127, 111);
    doc.text("Because every day deserves a treat", 105, finalY, { align: "center" });
    
    // Save PDF
    doc.save(`Invoice_${order.orderId}.pdf`);
  };

  return (
    <div className="container">
      <header className="header">
        <h1>Bakes in the Valley <span style={{fontSize: '0.9rem', color: '#64748b'}}>| Cake Manager Pro</span></h1>
        <button className="btn" onClick={generateInvoice}>Generate Invoice (PDF)</button>
      </header>

      <div className="card">
        <h2>New Order / Quotation</h2>
        <div style={{marginTop: '1.5rem'}} className="grid">
          <div className="form-group">
            <label>Customer Name</label>
            <input 
              value={order.customer} 
              onChange={e => setOrder({...order, customer: e.target.value})} 
              placeholder="Enter customer name" 
            />
          </div>
          <div className="form-group">
            <label>Order ID</label>
            <input 
              value={order.orderId} 
              onChange={e => setOrder({...order, orderId: e.target.value})} 
              placeholder="ORD-XXXX" 
            />
          </div>
          <div className="form-group">
            <label>Date</label>
            <input 
              type="date"
              value={order.date} 
              onChange={e => setOrder({...order, date: e.target.value})} 
            />
          </div>
          <div className="form-group">
            <label>Cake Type</label>
            <select value={order.cakeType} onChange={e => setOrder({...order, cakeType: e.target.value})}>
              {CAKE_TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Decoration Level</label>
            <select value={order.decorationLevel} onChange={e => setOrder({...order, decorationLevel: e.target.value})}>
              {DECORATION_LEVELS.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Flavor</label>
            <select value={order.flavor} onChange={e => setOrder({...order, flavor: e.target.value})}>
              {FLAVORS.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Weight (lbs)</label>
            <input 
              type="number" 
              min="1" 
              step="0.5"
              value={order.weight} 
              onChange={e => setOrder({...order, weight: parseFloat(e.target.value) || 1})} 
            />
          </div>
          <div className="form-group">
            <label>Price per lb (PKR)</label>
            <input 
              type="number" 
              min="100" 
              value={order.pricePerLb} 
              onChange={e => setOrder({...order, pricePerLb: parseFloat(e.target.value) || 0})} 
            />
          </div>
        </div>
        
        <div style={{marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0'}}>
          <h3 style={{color: 'var(--primary)', marginBottom: '1rem'}}>
            Total Price: PKR {(order.weight * order.pricePerLb).toLocaleString()}
          </h3>
          <button className="btn" style={{width: '100%'}} onClick={generateInvoice}>
            Download Invoice PDF
          </button>
        </div>
      </div>
      
      <p className="tagline">Because every day deserves a treat</p>
    </div>
  );
}

export default App;

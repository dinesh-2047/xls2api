import * as XLSX from "xlsx";

export function createSampleWorkbookFile() {
  const products = [
    { id: 101, sku: "KEY-MECH-01", name: "Tactile Mechanical Keyboard", category: "Peripherals", price: 129.99, stock: 42, in_stock: true },
    { id: 102, sku: "MOU-PRO-02", name: "Ultralight Wireless Mouse", category: "Peripherals", price: 79.5, stock: 88, in_stock: true },
    { id: 103, sku: "MON-4K-03", name: "27\" Studio 4K Display", category: "Monitors", price: 489.0, stock: 14, in_stock: true },
    { id: 104, sku: "HUB-USB-04", name: "Thunderbolt 4 Dock", category: "Accessories", price: 199.0, stock: 0, in_stock: false },
    { id: 105, sku: "MIC-POD-05", name: "Cardioid USB-C Condenser Mic", category: "Audio", price: 115.0, stock: 29, in_stock: true },
    { id: 106, sku: "CHR-ERG-06", name: "Mesh Task Chair", category: "Furniture", price: 349.0, stock: 9, in_stock: true },
  ];

  const orders = [
    { order_id: "ORD-9001", customer: "Ava Lin", email: "ava@acme.dev", product_sku: "KEY-MECH-01", qty: 2, total_usd: 259.98, status: "shipped", order_date: "2026-12-10" },
    { order_id: "ORD-9002", customer: "Mateo Silva", email: "mateo@studio.io", product_sku: "MON-4K-03", qty: 1, total_usd: 489.0, status: "processing", order_date: "2026-12-12" },
    { order_id: "ORD-9003", customer: "Nora Patel", email: "nora@cloudops.net", product_sku: "MOU-PRO-02", qty: 3, total_usd: 238.5, status: "delivered", order_date: "2026-12-14" },
    { order_id: "ORD-9004", customer: "Liam Chen", email: "liam@forge.ai", product_sku: "MIC-POD-05", qty: 1, total_usd: 115.0, status: "shipped", order_date: "2026-12-15" },
    { order_id: "ORD-9005", customer: "Sofia Kim", email: "sofia@pixel.co", product_sku: "CHR-ERG-06", qty: 2, total_usd: 698.0, status: "paid", order_date: "2026-12-16" },
  ];

  const team = [
    { member: "Hannah Brooks", role: "Lead Engineer", department: "Platform", remote: true, location: "Austin" },
    { member: "Devon Park", role: "API Architect", department: "Infrastructure", remote: true, location: "Seattle" },
    { member: "Elena Rossi", role: "Product Designer", department: "Design", remote: false, location: "New York" },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(products), "Products");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(orders), "Orders");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(team), "Team");

  const buffer = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  return new File([buffer], "ecommerce-starter.xlsx", {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}


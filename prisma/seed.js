/* Seeds a realistic demo workspace: `node prisma/seed.js`
   Login: demo@balticauto.dev / demo1234 */
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

const DEMO_SLUG = "baltic-auto-supply";

function daysAgo(n, hour = 10, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, minute + Math.floor(Math.random() * 45), 0, 0);
  return d;
}
function daysFromNow(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(17, 0, 0, 0);
  return d;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function main() {
  // Re-seedable: wipe any previous demo workspace
  const existing = await prisma.company.findUnique({ where: { slug: DEMO_SLUG } });
  if (existing) {
    const companyId = existing.id;
    await prisma.inventoryHistory.deleteMany({ where: { item: { companyId } } });
    await prisma.inventoryCustomValue.deleteMany({ where: { item: { companyId } } });
    await prisma.inventoryItem.deleteMany({ where: { companyId } });
    await prisma.inventoryCustomField.deleteMany({ where: { companyId } });
    await prisma.inventoryCategory.deleteMany({ where: { companyId } });
    await prisma.activityLog.deleteMany({ where: { companyId } });
    await prisma.task.deleteMany({ where: { companyId } });
    await prisma.client.deleteMany({ where: { companyId } });
    await prisma.user.deleteMany({ where: { companyId } });
    await prisma.company.delete({ where: { id: companyId } });
  }

  const company = await prisma.company.create({
    data: { name: "Baltic Auto Supply", slug: DEMO_SLUG },
  });

  const password = await bcrypt.hash("demo1234", 10);
  const [nik, laura, marks] = await Promise.all([
    prisma.user.create({
      data: { email: "demo@balticauto.dev", name: "Nik Yukhnevich", password, role: "OWNER", companyId: company.id },
    }),
    prisma.user.create({
      data: { email: "laura@balticauto.dev", name: "Laura Ozola", password, role: "MEMBER", companyId: company.id },
    }),
    prisma.user.create({
      data: { email: "marks@balticauto.dev", name: "Marks Berzins", password, role: "MEMBER", companyId: company.id },
    }),
  ]);
  const users = [nik, laura, marks];

  // ---- Clients (created over the last ~6 months for the growth chart) ----
  const clientData = [
    ["Umatex Garage", "info@umatex.lv", "+371 2644 8091", "Umatex SIA", "Tire & TPMS service shop outside Riga. Orders seasonal tire stock twice a year."],
    ["Riga City Motors", "parts@rcmotors.lv", "+371 6710 2233", "RCM Group", "Large dealership service center. Net-30 payment terms."],
    ["Andris Kalnins", "andris.k@inbox.lv", "+371 2911 4567", null, "Independent mechanic, weekend orders mostly."],
    ["AutoFix Jurmala", "service@autofix.lv", "+371 6775 8899", "AutoFix SIA", "Body shop, orders paint supplies and consumables."],
    ["TransBaltic Fleet", "fleet@transbaltic.ee", "+372 5301 7788", "TransBaltic OU", "Estonian trucking company, 40+ vehicle fleet maintenance."],
    ["Elina Petersone", "elina.p@gmail.com", "+371 2688 3321", null, "Detailing studio owner, monthly consumables order."],
    ["Vilnius Speed Shop", "orders@vss.lt", "+370 6123 4455", "VSS UAB", "Performance parts reseller in Lithuania."],
    ["Green Line Taxi", "garage@greenline.lv", "+371 6720 5511", "Green Line SIA", "Taxi fleet, brake and suspension parts on rotation."],
    ["Marek Tamm", "marek.tamm@mail.ee", "+372 5566 2109", null, "Restores classic Volvos, hard-to-find parts requests."],
    ["Daugava Logistics", "tech@daugavalog.lv", "+371 6789 0044", "Daugava Log SIA", "Van fleet, quarterly service contracts."],
    ["PitStop Liepaja", "info@pitstop-liepaja.lv", "+371 6342 1177", "PitStop SIA", "Quick service chain, 3 locations."],
    ["Karlis Auto", "karlis@karlisauto.lv", "+371 2933 6820", null, "Small garage, pays cash, orders weekly."],
    ["NordWheels OÜ", "sales@nordwheels.ee", "+372 5622 9010", "NordWheels", "Rim and wheel importer, bulk tire orders."],
    ["Salaspils Service", "ss@salaspils-auto.lv", "+371 6794 2266", "SS Auto SIA", "General repair shop near the Riga HES."],
    ["Baltic EV Center", "workshop@balticev.lv", "+371 6600 1234", "Baltic EV SIA", "EV-only workshop, orders diagnostic gear."],
    ["Tukums Truck Parts", "parts@ttp.lv", "+371 6312 5580", "TTP SIA", "Heavy vehicle parts, monthly invoicing."],
    ["Ivan Sokolov", "ivan.sokolov@inbox.lv", "+371 2755 9932", null, "Mobile mechanic, urgent same-day orders."],
    ["Ogre Motorsport", "team@ogremotorsport.lv", "+371 2601 7454", "OMS Racing", "Rally team, seasonal bulk orders before events."],
  ];

  const clients = [];
  for (let i = 0; i < clientData.length; i++) {
    const [name, email, phone, companyName, notes] = clientData[i];
    // Spread creation over ~180 days, denser recently
    const age = Math.floor(Math.pow(Math.random(), 1.6) * 180);
    clients.push(
      await prisma.client.create({
        data: {
          name, email, phone, company: companyName, notes,
          companyId: company.id,
          createdAt: daysAgo(age),
        },
      })
    );
  }

  // ---- Inventory ----
  const categories = {};
  for (const [name, color] of [
    ["Tires", "#3b82f6"],
    ["Brakes", "#ef4444"],
    ["Lubricants", "#f59e0b"],
    ["Electrical", "#8b5cf6"],
    ["Suspension", "#10b981"],
    ["Accessories", "#64748b"],
  ]) {
    categories[name] = await prisma.inventoryCategory.create({
      data: { name, color, companyId: company.id },
    });
  }

  const supplierField = await prisma.inventoryCustomField.create({
    data: { label: "Supplier", fieldType: "text", companyId: company.id },
  });
  const warrantyField = await prisma.inventoryCustomField.create({
    data: { label: "Warranty (months)", fieldType: "number", companyId: company.id },
  });
  const locationField = await prisma.inventoryCustomField.create({
    data: { label: "Warehouse zone", fieldType: "select", options: "A1, A2, B1, B2, C1", companyId: company.id },
  });

  const itemData = [
    // name, sku, cat, qty, minQty, unit, price, supplier, warranty
    ["Continental EcoContact 6 205/55 R16", "TIR-CON-2055", "Tires", 48, 16, "pcs", 89.9, "Continental Baltics", 24],
    ["Michelin CrossClimate 2 225/45 R17", "TIR-MIC-2254", "Tires", 12, 16, "pcs", 124.5, "Michelin Nordic", 24],
    ["Nokian Hakkapeliitta R5 195/65 R15", "TIR-NOK-1956", "Tires", 64, 20, "pcs", 98.0, "Nokian Tyres", 24],
    ["Brembo brake pads P85020", "BRK-BRE-85020", "Brakes", 22, 10, "sets", 42.3, "Brembo Polska", 12],
    ["ATE brake discs 24.0122", "BRK-ATE-0122", "Brakes", 8, 10, "pcs", 55.8, "ATE Continental", 12],
    ["TRW brake fluid DOT 4 1L", "BRK-TRW-DOT4", "Brakes", 35, 12, "pcs", 8.9, "TRW Aftermarket", null],
    ["Castrol EDGE 5W-30 4L", "LUB-CAS-5W30", "Lubricants", 41, 15, "pcs", 38.5, "Castrol Baltic", null],
    ["Mobil 1 ESP 0W-40 4L", "LUB-MOB-0W40", "Lubricants", 9, 12, "pcs", 46.0, "ExxonMobil", null],
    ["Liqui Moly gear oil 75W-90 1L", "LUB-LIQ-75W90", "Lubricants", 27, 8, "pcs", 14.2, "Liqui Moly GmbH", null],
    ["Varta Blue Dynamic 74Ah battery", "ELE-VAR-74AH", "Electrical", 14, 6, "pcs", 82.0, "Varta / Clarios", 24],
    ["Bosch S5 100Ah battery", "ELE-BOS-100AH", "Electrical", 5, 6, "pcs", 129.9, "Bosch Latvia", 36],
    ["NGK spark plugs LZKAR6AP-11", "ELE-NGK-LZ6", "Electrical", 88, 30, "pcs", 6.4, "NGK Europe", null],
    ["Osram Night Breaker H7 duo", "ELE-OSR-H7", "Electrical", 31, 10, "sets", 19.9, "Osram", 12],
    ["KYB Excel-G shock absorber 341192", "SUS-KYB-341192", "Suspension", 16, 8, "pcs", 48.7, "KYB Europe", 24],
    ["Lemforder control arm 27192", "SUS-LEM-27192", "Suspension", 7, 8, "pcs", 61.5, "ZF Aftermarket", 24],
    ["Sachs clutch kit 3000 950 660", "SUS-SAC-950660", "Suspension", 4, 4, "sets", 189.0, "ZF Aftermarket", 12],
    ["TPMS sensor universal 433MHz", "ACC-TPM-433", "Accessories", 52, 20, "pcs", 24.9, "Schrader", 12],
    ["Wiper blades Bosch Aerotwin A863S", "ACC-BOS-A863S", "Accessories", 26, 10, "sets", 21.5, "Bosch Latvia", null],
    ["Microfiber cloth pack (10)", "ACC-MIC-10PK", "Accessories", 44, 15, "packs", 7.9, "Local wholesale", null],
    ["Diagnostic OBD-II adapter VCDS", "ACC-OBD-VCDS", "Accessories", 3, 2, "pcs", 349.0, "Ross-Tech", 12],
  ];

  const items = [];
  for (const [name, sku, cat, qty, minQty, unit, price, supplier, warranty] of itemData) {
    const item = await prisma.inventoryItem.create({
      data: {
        name, sku, quantity: qty, minQuantity: minQty, unit, price,
        categoryId: categories[cat].id,
        companyId: company.id,
        createdAt: daysAgo(60 + Math.floor(Math.random() * 100)),
        customValues: {
          create: [
            { fieldId: supplierField.id, value: supplier },
            ...(warranty ? [{ fieldId: warrantyField.id, value: String(warranty) }] : []),
            { fieldId: locationField.id, value: pick(["A1", "A2", "B1", "B2", "C1"]) },
          ],
        },
      },
    });
    items.push(item);

    // Stock movement history over the last ~45 days
    const movements = 2 + Math.floor(Math.random() * 4);
    for (let m = 0; m < movements; m++) {
      const restock = Math.random() > 0.45;
      await prisma.inventoryHistory.create({
        data: {
          itemId: item.id,
          change: restock ? 5 + Math.floor(Math.random() * 20) : -(1 + Math.floor(Math.random() * 8)),
          reason: restock ? pick(["Supplier delivery", "Restock order", "Returned stock"]) : pick(["Sold", "Client order", "Damaged — written off"]),
          userId: pick(users).id,
          createdAt: daysAgo(Math.floor(Math.random() * 45), 9 + Math.floor(Math.random() * 8)),
        },
      });
    }
  }

  // ---- Tasks ----
  const taskData = [
    // title, desc, status, priority, dueInDays (null = none), clientName
    ["Send winter tire pre-order to Nokian", "Confirm quantities for Hakkapeliitta R5 before the September price increase.", "IN_PROGRESS", "HIGH", 3, "Umatex Garage"],
    ["Prepare Q3 invoice for TransBaltic", "Include the June brake pad bulk order and fleet discount.", "TODO", "HIGH", 1, "TransBaltic Fleet"],
    ["Follow up on Michelin restock", "CrossClimate 2 down to 12 units, below threshold of 16.", "TODO", "URGENT", 0, "NordWheels OÜ"],
    ["Deliver TPMS sensors to Umatex", "40 units for the autumn season, Nik confirmed pickup Friday.", "IN_PROGRESS", "MEDIUM", 2, "Umatex Garage"],
    ["Quote suspension kit for rally car", "KYB + Lemforder combo, event is in 3 weeks.", "TODO", "HIGH", 5, "Ogre Motorsport"],
    ["Chase overdue payment", "Invoice #2041 is 15 days late. Call accounting.", "TODO", "URGENT", -4, "Green Line Taxi"],
    ["Set up net-30 terms contract", "Legal reviewed the draft, needs both signatures.", "IN_PROGRESS", "MEDIUM", 7, "Riga City Motors"],
    ["Source Volvo 240 door seals", "Marek needs OEM or quality repro, check Skandix catalog.", "TODO", "LOW", 14, "Marek Tamm"],
    ["Schedule EV diagnostic tool demo", "Baltic EV wants a VCDS + charger tester walkthrough.", "TODO", "MEDIUM", 6, "Baltic EV Center"],
    ["Annual price list update", "Apply new supplier price sheets across all categories.", "IN_PROGRESS", "MEDIUM", 10, null],
    ["Inventory audit — zone B", "Count check on brakes and lubricants after last week's discrepancy.", "TODO", "MEDIUM", 4, null],
    ["Renew warehouse insurance", "Policy expires end of month, get 2 competing quotes.", "TODO", "HIGH", 9, null],
    ["Confirm Castrol delivery date", "PO #881 — supplier said this week, no tracking yet.", "DONE", "MEDIUM", -2, "Karlis Auto"],
    ["Send catalog to Vilnius Speed Shop", "Performance section + reseller pricing tier.", "DONE", "LOW", -5, "Vilnius Speed Shop"],
    ["Replace batch of damaged wipers", "6 Aerotwin sets crushed in transit, claim filed with carrier.", "DONE", "MEDIUM", -6, "PitStop Liepaja"],
    ["Fleet brake order for Daugava", "24 sets of Brembo pads + 12 disc pairs, confirmed and shipped.", "DONE", "HIGH", -8, "Daugava Logistics"],
    ["Onboard AutoFix as monthly account", "Credit check passed, first standing order placed.", "DONE", "MEDIUM", -12, "AutoFix Jurmala"],
    ["Battery stock rotation", "Moved older Varta units to front, FIFO labels updated.", "DONE", "LOW", -9, null],
    ["Update TPMS fitting guide", "New Schrader sensor generation, updated PDF sent to clients.", "DONE", "LOW", -15, "Umatex Garage"],
    ["Reconcile May supplier invoices", "All matched except one Bosch credit note.", "DONE", "MEDIUM", -20, null],
  ];

  const clientByName = Object.fromEntries(clients.map((c) => [c.name, c]));
  const tasks = [];
  for (const [title, description, status, priority, dueIn, clientName] of taskData) {
    tasks.push(
      await prisma.task.create({
        data: {
          title, description, status, priority,
          dueDate: dueIn === null ? null : daysFromNow(dueIn),
          clientId: clientName ? clientByName[clientName].id : null,
          companyId: company.id,
          createdAt: daysAgo(Math.floor(Math.random() * 30) + (status === "DONE" ? 10 : 0)),
        },
      })
    );
  }

  // ---- Activity log (last 30 days, denser on weekdays) ----
  const activityTemplates = [
    ["CREATE", "Client", () => `Created client "${pick(clients).name}"`],
    ["UPDATE", "Client", () => `Updated client "${pick(clients).name}"`],
    ["CREATE", "Task", () => `Created task "${pick(tasks).title}"`],
    ["UPDATE", "Task", () => `Updated task "${pick(tasks).title}"`],
    ["UPDATE", "Task", () => `Moved "${pick(tasks).title}" to Done`],
    ["CREATE", "InventoryItem", () => `Created item "${pick(items).name}"`],
    ["UPDATE", "InventoryItem", () => `Adjusted stock for "${pick(items).name}"`],
    ["UPDATE", "InventoryItem", () => `Updated price for "${pick(items).name}"`],
  ];

  for (let day = 29; day >= 0; day--) {
    const date = daysAgo(day);
    const weekend = [0, 6].includes(date.getDay());
    const actions = weekend ? Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 6);
    for (let a = 0; a < actions; a++) {
      const [action, entityType, gen] = pick(activityTemplates);
      await prisma.activityLog.create({
        data: {
          action, entityType,
          entityId: "seed",
          description: gen(),
          companyId: company.id,
          userId: pick(users).id,
          createdAt: daysAgo(day, 8 + Math.floor(Math.random() * 10)),
        },
      });
    }
  }

  const counts = {
    clients: clients.length,
    tasks: tasks.length,
    items: items.length,
    activity: await prisma.activityLog.count({ where: { companyId: company.id } }),
  };
  console.log(`Seeded "${company.name}" (${DEMO_SLUG})`, counts);
  console.log("Login: demo@balticauto.dev / demo1234");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const state={token:localStorage.getItem('ff_token'),user:null,categories:[],page:'dashboard',charts:{},transactions:[]};
const money=n=>'₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:0,maximumFractionDigits:2});
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));
const today=()=>new Date().toISOString().slice(0,10);
const API_BASE = 'https://financeflow-2u1p.onrender.com';

async function api(url, opts = {}) {
    const headers = {
        'Content-Type': 'application/json',
        ...(opts.headers || {})
    };

    if (state.token) {
        headers.Authorization = 'Bearer ' + state.token;
    }

    const response = await fetch(`${API_BASE}${url}`, {
        ...opts,
        headers
    });

    let data = {};

    try {
        data = await response.json();
    } catch {}

    if (!response.ok) {
        throw new Error(data.message || 'Request failed');
    }

    return data;
}
function toast(msg,type='ok'){const t=$('#toast');t.textContent=msg;t.className=type;clearTimeout(window.__toast);window.__toast=setTimeout(()=>t.className='',3000)}
function setAuth(mode){$$('.tab').forEach(x=>x.classList.toggle('active',x.dataset.auth===mode));$('#loginForm').classList.toggle('hidden',mode!=='login');$('#registerForm').classList.toggle('hidden',mode!=='register')}
async function login(email,password){try{const d=await api('/api/auth/login',{method:'POST',body:JSON.stringify({email,password})});state.token=d.token;localStorage.setItem('ff_token',d.token);state.user=d.user;await enterApp();toast('Welcome back, '+d.user.name.split(' ')[0]+'!')}catch(e){toast(e.message,'err')}}
async function register(){try{const d=await api('/api/auth/register',{method:'POST',body:JSON.stringify({name:$('#regName').value,email:$('#regEmail').value,password:$('#regPassword').value})});state.token=d.token;localStorage.setItem('ff_token',d.token);state.user=d.user;await enterApp();toast('Account created successfully')}catch(e){toast(e.message,'err')}}
async function enterApp(){ $('#authView').classList.add('hidden');$('#appView').classList.remove('hidden');$('#userName').textContent=state.user.name;$('#avatar').textContent=state.user.name.charAt(0).toUpperCase();await loadCategories();await loadNotifications();renderPage('dashboard') }
function logout(){state.token=null;localStorage.removeItem('ff_token');location.reload()}
async function loadCategories(){state.categories=await api('/api/categories')}
async function loadNotifications(){try{const n=await api('/api/notifications');$('#notifBadge').textContent=n.filter(x=>!x.is_read).length}catch{}}
function nav(){ $$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===state.page));$('#pageTitle').textContent=state.page[0].toUpperCase()+state.page.slice(1); }
async function renderPage(page){state.page=page;nav();const c=$('#pageContent');c.innerHTML='<div class="panel empty">Loading…</div>';try{if(page==='dashboard')await dashboard(c);else if(page==='transactions')await transactionsPage(c);else if(page==='budgets')await budgetsPage(c);else if(page==='analytics')await analyticsPage(c);else if(page==='reports')await reportsPage(c);else if(page==='categories')await categoriesPage(c);else await notificationsPage(c)}catch(e){c.innerHTML=`<div class="panel empty">${esc(e.message)}</div>`}}
async function dashboard(c){const d=await api('/api/dashboard');c.innerHTML=`<div class="page"><div class="stats"><div class="stat"><span class="label">TOTAL INCOME</span><div class="value green">${money(d.totals.income)}</div><small>This month</small></div><div class="stat"><span class="label">TOTAL EXPENSES</span><div class="value red">${money(d.totals.expenses)}</div><small>This month</small></div><div class="stat"><span class="label">AVAILABLE BALANCE</span><div class="value purple">${money(d.totals.balance)}</div><small>Income minus expenses</small></div><div class="stat"><span class="label">TRANSACTIONS</span><div class="value cyan">${d.totals.transaction_count}</div><small>Recorded this month</small></div></div><div class="grid-2"><div class="panel"><div class="panel-head"><h3>Spending overview</h3><span>Last 6 months</span></div><div class="chart-box"><canvas id="dashChart"></canvas></div></div><div class="panel"><div class="panel-head"><h3>Expense breakdown</h3><span>This month</span></div><div class="chart-box"><canvas id="pieChart"></canvas></div></div></div><div class="grid-2"><div class="panel"><div class="panel-head"><h3>Recent transactions</h3><button class="mini-btn" data-go="transactions">View all</button></div><div class="recent-list">${d.recent.length?d.recent.map(row).join(''):'<div class="empty">No transactions yet.</div>'}</div></div><div class="panel"><div class="panel-head"><h3>Budget health</h3><button class="mini-btn" data-go="budgets">Manage</button></div>${d.budgets.length?d.budgets.slice(0,5).map(budgetMini).join(''):'<div class="empty">No budgets for this month.</div>'}</div></div></div>`;
const a=await api('/api/analytics');drawLine('dashChart',a.monthly.map(x=>x.month.slice(5)),a.monthly.map(x=>x.income),a.monthly.map(x=>x.expenses));drawPie('pieChart',d.byCategory.map(x=>x.category),d.byCategory.map(x=>x.amount));$$('[data-go]').forEach(x=>x.onclick=()=>renderPage(x.dataset.go));}
function row(x){return `<div class="recent-row"><div class="cat-dot" style="color:${esc(x.color)}">${x.type==='income'?'↗':'↘'}</div><div><b>${esc(x.description)}</b><small>${esc(x.category)} · ${new Date(x.transaction_date).toLocaleDateString('en-IN')}</small></div><span class="amount ${x.type==='income'?'green':'red'}">${x.type==='income'?'+':'−'}${money(x.amount)}</span></div>`}
function budgetMini(x){const p=Math.min(100,(x.spent/x.amount)*100);return `<div style="margin-bottom:15px"><div class="budget-meta"><b>${esc(x.category)}</b><span>${money(x.spent)} / ${money(x.amount)}</span></div><div class="progress"><i style="width:${p}%"></i></div></div>`}
function destroyCharts(){Object.values(state.charts).forEach(c=>c.destroy());state.charts={}}
function drawLine(id,labels,income,expenses){destroyCharts();const ctx=$('#'+id);if(!ctx)return;state.charts.line=new Chart(ctx,{type:'line',data:{labels,datasets:[{label:'Income',data:income,borderColor:'#22c55e',backgroundColor:'rgba(34,197,94,.1)',fill:true,tension:.35},{label:'Expenses',data:expenses,borderColor:'#ef4444',backgroundColor:'rgba(239,68,68,.05)',fill:true,tension:.35}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:'#aab1c0',font:{size:10}}}},scales:{x:{ticks:{color:'#737c8f'},grid:{display:false}},y:{ticks:{color:'#737c8f'},grid:{color:'#202532'}}}}})}
function drawPie(id,labels,data){const ctx=$('#'+id);if(!ctx)return;state.charts.pie=new Chart(ctx,{type:'doughnut',data:{labels,datasets:[{data,backgroundColor:['#8b5cf6','#22c55e','#ef4444','#06b6d4','#eab308','#ec4899','#3b82f6','#f97316'],borderWidth:0}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{color:'#aab1c0',font:{size:9},padding:12}}}}})}
async function transactionsPage(c){const tx=await api('/api/transactions');state.transactions=tx;c.innerHTML=`<div class="page"><div class="panel"><div class="toolbar"><div class="filter"><input id="txSearch" placeholder="Search transactions…"><select id="txFilter"><option value="">All types</option><option value="expense">Expenses</option><option value="income">Income</option></select></div><button id="addTx2" class="primary">＋ Add transaction</button></div></div><div class="panel"><div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Payment</th><th>Amount</th><th></th></tr></thead><tbody id="txBody"></tbody></table></div></div></div>`;renderTxTable(tx);$('#addTx2').onclick=()=>openTx();$('#txSearch').oninput=filterTx;$('#txFilter').onchange=filterTx}
function renderTxTable(list){$('#txBody').innerHTML=list.length?list.map(x=>`<tr><td>${new Date(x.transaction_date).toLocaleDateString('en-IN')}</td><td><b>${esc(x.description)}</b></td><td>${esc(x.category)}</td><td><span class="badge ${x.type}">${x.type}</span></td><td>${esc(x.payment_method)}</td><td class="${x.type==='income'?'green':'red'}"><b>${x.type==='income'?'+':'−'}${money(x.amount)}</b></td><td><button class="mini-btn editTx" data-id="${x.id}">Edit</button> <button class="mini-btn danger delTx" data-id="${x.id}">Delete</button></td></tr>`).join(''):'<tr><td colspan="7" class="empty">No transactions found.</td></tr>';$$('.editTx').forEach(b=>b.onclick=()=>{const x=state.transactions.find(t=>t.id==b.dataset.id);openTx(x)});$$('.delTx').forEach(b=>b.onclick=()=>deleteTx(b.dataset.id))}
function filterTx(){const q=$('#txSearch').value.toLowerCase(),t=$('#txFilter').value;renderTxTable(state.transactions.filter(x=>(!t||x.type===t)&&(!q||(`${x.description} ${x.category}`).toLowerCase().includes(q))))}
async function deleteTx(id){if(!confirm('Delete this transaction?'))return;try{await api('/api/transactions/'+id,{method:'DELETE'});toast('Transaction deleted');renderPage('transactions')}catch(e){toast(e.message,'err')}}
async function budgetsPage(c){const month=new Date().toISOString().slice(0,7);const b=await api('/api/budgets?month='+month);const cats=state.categories.filter(x=>x.type==='expense');c.innerHTML=`<div class="page"><div class="panel"><div class="panel-head"><div><h3>Monthly budgets</h3><span>Set category limits and track progress</span></div></div><form id="budgetForm" class="inline-form"><select id="budgetCat">${cats.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select><input id="budgetAmount" type="number" min="1" placeholder="Budget amount (₹)" required><input id="budgetMonth" type="month" value="${month}" required><button class="primary">Save budget</button></form></div><div class="budget-grid">${b.length?b.map(x=>{const p=Math.min(100,x.spent/x.amount*100);return `<div class="budget-card"><h4>${esc(x.category)}</h4><div class="budget-meta"><span>Spent ${money(x.spent)}</span><span>Limit ${money(x.amount)}</span></div><div class="progress"><i style="width:${p}%"></i></div><div class="budget-meta"><span>${Math.round(p)}% used</span><button class="mini-btn danger delBudget" data-id="${x.id}">Delete</button></div></div>`}).join(''):'<div class="panel empty" style="grid-column:1/-1">No budgets yet.</div>'}</div></div>`;$('#budgetForm').onsubmit=async e=>{e.preventDefault();try{await api('/api/budgets',{method:'POST',body:JSON.stringify({category_id:$('#budgetCat').value,amount:$('#budgetAmount').value,month:$('#budgetMonth').value})});toast('Budget saved');renderPage('budgets')}catch(err){toast(err.message,'err')}};$$('.delBudget').forEach(b=>b.onclick=async()=>{if(confirm('Delete this budget?')){await api('/api/budgets/'+b.dataset.id,{method:'DELETE'});renderPage('budgets')}})}
async function analyticsPage(c){const a=await api('/api/analytics');c.innerHTML=`<div class="page"><div class="grid-2"><div class="panel"><div class="panel-head"><h3>Income vs expenses</h3><span>6-month trend</span></div><div class="chart-box"><canvas id="anLine"></canvas></div></div><div class="panel"><div class="panel-head"><h3>Spending by category</h3><span>Last 6 months</span></div><div class="chart-box"><canvas id="anPie"></canvas></div></div></div><div class="panel"><div class="panel-head"><h3>Category insights</h3><span>Sorted by spending</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Category</th><th>Amount</th><th>Share</th></tr></thead><tbody>${(()=>{const total=a.categories.reduce((s,x)=>s+x.amount,0);return a.categories.map(x=>`<tr><td>${esc(x.category)}</td><td>${money(x.amount)}</td><td>${total?Math.round(x.amount/total*100):0}%</td></tr>`).join('')})()}</tbody></table></div></div></div>`;drawLine('anLine',a.monthly.map(x=>x.month),a.monthly.map(x=>x.income),a.monthly.map(x=>x.expenses));drawPie('anPie',a.categories.map(x=>x.category),a.categories.map(x=>x.amount))}
async function reportsPage(c){const to=today(),from=new Date();from.setDate(1);const f=from.toISOString().slice(0,10);const r=await api(`/api/reports?from=${f}&to=${to}`);c.innerHTML=`<div class="page"><div class="panel"><div class="toolbar"><label class="filter"><input id="reportFrom" type="date" value="${f}"><input id="reportTo" type="date" value="${to}"></label><button id="loadReport" class="primary">Generate report</button><button id="csvReport" class="ghost">Export CSV</button><button id="printReport" class="ghost">Print / Save PDF</button></div></div><div id="reportArea">${reportHtml(r)}</div></div>`;$('#loadReport').onclick=async()=>{$('#reportArea').innerHTML=reportHtml(await api(`/api/reports?from=${$('#reportFrom').value}&to=${$('#reportTo').value}`))};$('#csvReport').onclick=()=>exportCsv(r.transactions);$('#printReport').onclick=()=>window.print()}
function reportHtml(r){return `<div class="panel"><div class="panel-head"><div><h3>Financial report</h3><span>${r.from} → ${r.to}</span></div></div><div class="report-summary"><div class="report-box"><span>INCOME</span><b class="green">${money(r.summary.income)}</b></div><div class="report-box"><span>EXPENSES</span><b class="red">${money(r.summary.expenses)}</b></div><div class="report-box"><span>NET</span><b class="purple">${money(r.summary.income-r.summary.expenses)}</b></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Amount</th></tr></thead><tbody>${r.transactions.length?r.transactions.map(x=>`<tr><td>${x.transaction_date}</td><td>${esc(x.description)}</td><td>${esc(x.category)}</td><td><span class="badge ${x.type}">${x.type}</span></td><td>${money(x.amount)}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">No records for this period.</td></tr>'}</tbody></table></div></div>`}
function exportCsv(rows){const head=['Date','Description','Category','Type','Amount','Payment'];const lines=[head,...rows.map(x=>[x.transaction_date,x.description,x.category,x.type,x.amount,x.payment_method])].map(r=>r.map(v=>`"${String(v??'').replace(/"/g,'""')}"`).join(','));const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/csv'}));a.download='financeflow-report.csv';a.click()}
async function categoriesPage(c){const cats=await api('/api/categories');const custom=cats.filter(x=>x.user_id);c.innerHTML=`<div class="page"><div class="panel"><div class="panel-head"><div><h3>Category management</h3><span>Built-in categories plus your custom categories</span></div></div><form id="catForm" class="inline-form"><input id="catName" placeholder="Category name" required><select id="catType"><option value="expense">Expense</option><option value="income">Income</option></select><input id="catColor" type="color" value="#8b5cf6" style="max-width:70px;padding:4px"><button class="primary">Add category</button></form></div><div class="category-grid">${cats.map(x=>`<div class="category-card"><div class="left"><i class="color-dot" style="background:${esc(x.color)}"></i><div><b>${esc(x.name)}</b><div class="kpi-note">${x.type}</div></div></div>${x.user_id?`<button class="mini-btn danger delCat" data-id="${x.id}">Delete</button>`:'<span class="kpi-note">Default</span>'}</div>`).join('')}</div></div>`;$('#catForm').onsubmit=async e=>{e.preventDefault();try{await api('/api/categories',{method:'POST',body:JSON.stringify({name:$('#catName').value,type:$('#catType').value,color:$('#catColor').value})});await loadCategories();toast('Category added');renderPage('categories')}catch(err){toast(err.message,'err')}};$$('.delCat').forEach(b=>b.onclick=async()=>{if(confirm('Delete this custom category?')){try{await api('/api/categories/'+b.dataset.id,{method:'DELETE'});await loadCategories();renderPage('categories')}catch(e){toast(e.message,'err')}}})}
async function notificationsPage(c){const n=await api('/api/notifications');c.innerHTML=`<div class="page"><div class="panel"><div class="panel-head"><div><h3>Notifications</h3><span>Budget alerts and account updates</span></div><button id="readAll" class="ghost">Mark all read</button></div>${n.length?n.map(x=>`<div class="notice ${x.is_read?'':'unread'}"><b>${esc(x.title)}</b><p>${esc(x.message)}</p><time>${new Date(x.created_at).toLocaleString('en-IN')}</time></div>`).join(''):'<div class="empty">You are all caught up.</div>'}</div></div>`;$('#readAll').onclick=async()=>{await api('/api/notifications/read-all',{method:'POST'});loadNotifications();renderPage('notifications')}}
function openTx(x=null){$('#modalTitle').textContent=x?'Edit transaction':'Add transaction';$('#txId').value=x?.id||'';$('#txType').value=x?.type||'expense';$('#txAmount').value=x?.amount||'';$('#txDescription').value=x?.description||'';$('#txDate').value=x?String(x.transaction_date).slice(0,10):today();$('#txPayment').value=x?.payment_method||'UPI';fillTxCats();if(x)$('#txCategory').value=x.category_id||'';$('#modal').classList.remove('hidden')}
function fillTxCats(){const type=$('#txType').value;$('#txCategory').innerHTML=state.categories.filter(x=>x.type===type).map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('')}
async function saveTx(e){e.preventDefault();try{const body={type:$('#txType').value,amount:$('#txAmount').value,description:$('#txDescription').value,category_id:$('#txCategory').value,transaction_date:$('#txDate').value,payment_method:$('#txPayment').value};const id=$('#txId').value;await api(id?'/api/transactions/'+id:'/api/transactions',{method:id?'PUT':'POST',body:JSON.stringify(body)});$('#modal').classList.add('hidden');toast(id?'Transaction updated':'Transaction added');renderPage(state.page)}catch(e){toast(e.message,'err')}}
$$('.tab').forEach(b=>b.onclick=()=>setAuth(b.dataset.auth));$('#loginBtn').onclick=()=>login($('#loginEmail').value,$('#loginPassword').value);$('#demoBtn').onclick=()=>login('demo@financeflow.com','Demo@123');$('#registerBtn').onclick=register;$('#logoutBtn').onclick=logout;$$('.nav-item').forEach(b=>b.onclick=()=>renderPage(b.dataset.page));$('#quickAdd').onclick=()=>openTx();$('#modalClose').onclick=()=>$('#modal').classList.add('hidden');$('#cancelModal').onclick=()=>$('#modal').classList.add('hidden');$('#transactionForm').onsubmit=saveTx;$('#txType').onchange=fillTxCats;
(async()=>{if(state.token){try{state.user=await api('/api/auth/me');await enterApp()}catch{localStorage.removeItem('ff_token');state.token=null}}})();

// =====================================================
// LAST MONTH TRANSACTION SUMMARY
// =====================================================

async function loadLastMonth() {

    try {

        // Get current date
        const today = new Date();

        // Previous month
        const previousMonth = new Date(
            today.getFullYear(),
            today.getMonth() - 1,
            1
        );

        // YYYY-MM format
        const year = previousMonth.getFullYear();

        const month = String(
            previousMonth.getMonth() + 1
        ).padStart(2, "0");

        const monthValue = `${year}-${month}`;

        // Human readable month name
        const monthName = previousMonth.toLocaleDateString(
            "en-IN",
            {
                month: "long",
                year: "numeric"
            }
        );

        // Show month name
        const monthElement =
            document.getElementById("lastMonthName");

        if (monthElement) {
            monthElement.textContent = monthName;
        }


        // Get dashboard data for previous month
        const response = await fetch(
           `${API_BASE}/api/dashboard?month=${monthValue}`,
            {
                headers: {
                    "Authorization":
                        `Bearer ${localStorage.getItem("ff_token")}`
                }
            }
        );


        if (!response.ok) {
            throw new Error("Unable to load last month data");
        }


        const data = await response.json();


        // -------------------------------
        // TOTAL EXPENSES
        // -------------------------------

        const expenses =
            Number(data.totals?.expenses || 0);


        const expensesElement =
            document.getElementById("lastMonthExpenses");


        if (expensesElement) {

            expensesElement.textContent =
                new Intl.NumberFormat(
                    "en-IN",
                    {
                        style: "currency",
                        currency: "INR",
                        maximumFractionDigits: 0
                    }
                ).format(expenses);

        }


        // -------------------------------
        // TOTAL TRANSACTIONS
        // -------------------------------

        const transactionCount =
            Number(
                data.totals?.transaction_count || 0
            );


        const transactionElement =
            document.getElementById(
                "lastMonthTransactions"
            );


        if (transactionElement) {
            transactionElement.textContent =
                transactionCount;
        }


    } catch (error) {

        console.error(
            "Last month summary error:",
            error
        );


        const monthElement =
            document.getElementById("lastMonthName");


        if (monthElement) {
            monthElement.textContent =
                "Unavailable";
        }


        const expensesElement =
            document.getElementById("lastMonthExpenses");


        if (expensesElement) {
            expensesElement.textContent =
                "₹0";
        }


        const transactionElement =
            document.getElementById(
                "lastMonthTransactions"
            );


        if (transactionElement) {
            transactionElement.textContent =
                "0";
        }

    }
}

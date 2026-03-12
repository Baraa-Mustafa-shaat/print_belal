const STORAGE_KEY = 'ordersDB_v3';
const getEl = id => document.getElementById(id);
const exists = id => !!getEl(id);
const nowTimestamp = () => new Date().toLocaleString('ar-EG');
const formatNumber = v => Number.isInteger(v) ? v.toString() : v.toFixed(2);
function getDiscountElement(){return getEl('discountAmount')||getEl('discount')||null;}
function getDiscountValue(){const el=getDiscountElement();if(!el)return 0;return Number(el.value)||0;}
function setDiscountValue(v){const el=getDiscountElement();if(!el)return;el.value=v===0?'':v;}

let orders = JSON.parse(localStorage.getItem(STORAGE_KEY))||[];
let tempItems = [];

const orderModalEl = getEl('orderModal');
const orderModal = orderModalEl?new bootstrap.Modal(orderModalEl):null;
const historyModalEl = getEl('historyModal');
const historyModal = historyModalEl?new bootstrap.Modal(historyModalEl):null;
const detailsModalEl = getEl('detailsModal');
const detailsModal = detailsModalEl?new bootstrap.Modal(detailsModalEl,{backdrop:'static',keyboard:false}):null;

let priceTable = [];

const CURRENT_USER = localStorage.getItem('loggedInUser') || 'موظف الاستقبال';
const IS_ADMIN = CURRENT_USER === 'admin';
const ADMIN_DASHBOARD_URL = 'admin.html';

window.deleteOrder = function(orderId, originalIndex) {
    if (!IS_ADMIN) {
        Swal.fire('غير مصرح', 'فقط المدير يمكنه حذف الطلبات بشكل جذري.', 'error');
        return;
    }

    Swal.fire({
        title: 'تأكيد الحذف الجذري!',
        html: `أنت تعمل كـ **${CURRENT_USER}**. هل أنت متأكد من حذف الطلب رقم **${orderId}**؟<br> <strong>هذا الطلب لن تتمكن من استرجاعه أبداً.</strong>`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'نعم، احذفه نهائياً',
        cancelButtonText: 'إلغاء'
    }).then((result) => {
        if (result.isConfirmed) {
            orders.splice(originalIndex, 1);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
            Swal.fire('تم الحذف!', `الطلب رقم ${orderId} تم حذفه بنجاح بواسطة المدير.`, 'success').then(() => {
                renderTable();
            });
        }
    });
};

function adminAlertInterval() {
    if (IS_ADMIN) {
        setInterval(() => {
            Swal.fire({
                title: '⚠️ تنبيه المدير (Admin Alert) ⚠️',
                html: 'أنت تعمل حالياً كـ **مدير**. أي طلب يتم حذفه من قبلك لن تستطيع استرجاعه! <br> **يرجى الحذر عند الحذف الجذري.**',
                icon: 'error',
                timer: 5000, 
                timerProgressBar: true,
                toast: false, 
                position: 'center', 
                showConfirmButton: true,
                confirmButtonText: 'فهمت',
                allowOutsideClick: false 
            });
        }, 19000); 
    }
}

function loadPriceDataFromJS(){
    if(typeof PRICE_DATA !== 'undefined' && Array.isArray(PRICE_DATA)){
        priceTable = PRICE_DATA.map(row => ({
            type: row['type'],
            semester: row['semester'] || '-',
            grade: row['grade'],
            branch: row['branch'] || '-',
            subject: row['subject'],
            price: Number(row['price'])
        }));
    } else {
        console.error("PRICE_DATA array not found or not an array.");
    }
}

document.addEventListener('DOMContentLoaded', () => {
    adminAlertInterval();
    const returnToAdminBtn = getEl('returnToAdminBtn'); 
    if (returnToAdminBtn) {
        returnToAdminBtn.addEventListener('click', () => {
            window.location.href = ADMIN_DASHBOARD_URL;
        });
    }
});

window.onload = ()=>{
    const empInput = getEl('employee'); if(empInput)empInput.value=CURRENT_USER;
    setDiscountValue(0);
    loadPriceDataFromJS();
    renderTable();
};

function toggleAccountDetails(){
    const methodEl = getEl('paymentMethod');
    const div = getEl('accountDetailsDiv');
    const paidInput = getEl('paidAmount');
    const method = methodEl?methodEl.value:'';
    if(div){
        if(method==='بنك'||method==='محفظة'){div.style.display='block';div.classList.remove('d-none');}
        else {div.style.display='none';}
    }
    if(method==='آجل (دين)'&&paidInput)paidInput.value=0;
}

function openModalForNew(){
    const form = getEl('orderForm'); if(form)form.reset();
    const editIndex = getEl('editIndex'); if(editIndex)editIndex.value="-1";
    const modalTitle = getEl('modalTitle'); if(modalTitle)modalTitle.innerText="إدخال طلب جديد";
    const orderDate = getEl('orderDate'); if(orderDate)orderDate.valueAsDate=new Date();
    const status = getEl('status'); if(status)status.value="لم يتم الطباعة";
    const emp = getEl('employee'); if(emp)emp.value=CURRENT_USER;
    setDiscountValue(0);
    toggleAccountDetails();
    if(orderModal)orderModal.show();
}

function openModalForEdit(index){
    const order = orders[index]; if(!order)return;
    const editIndex = getEl('editIndex'); if(editIndex)editIndex.value=index;
    const modalTitle = getEl('modalTitle'); if(modalTitle)modalTitle.innerText="تعديل الطلب: "+order.name;
    getEl('customerName').value=order.name||'';
    getEl('phone').value=order.phone||'';
    getEl('orderDetails').value=order.details||'';
    getEl('totalPrice').value=order.totalPrice||0;
    setDiscountValue(order.discount||0);
    getEl('paidAmount').value=order.paidAmount||0;
    getEl('paymentMethod').value=order.payment||'كاش';
    getEl('orderDate').value=order.date||'';
    getEl('status').value=order.status||'لم يتم الطباعة';
    getEl('employee').value=order.employee||CURRENT_USER;
    getEl('accountName').value=order.accountName||'';
    getEl('accountPhone').value=order.accountPhone||'';
    toggleAccountDetails();
    if(orderModal)orderModal.show();
}

function saveData(){
    const index = getEl('editIndex')?getEl('editIndex').value:"-1";
    const name = getEl('customerName').value.trim();
    const phone = getEl('phone').value.trim();
    const details = getEl('orderDetails').value.trim();
    const total = Number(getEl('totalPrice').value)||0;
    const discount = getDiscountValue();
    const paid = Number(getEl('paidAmount').value)||0;
    const payment = getEl('paymentMethod').value;
    const date = getEl('orderDate').value;
    const status = getEl('status').value;
    const emp = getEl('employee').value;
    const accountName = getEl('accountName').value.trim();
    const accountPhone = getEl('accountPhone').value.trim();
    if(!name)return Swal.fire('تنبيه','الرجاء كتابة اسم العميل','warning');
    if(!details)return Swal.fire('تنبيه','الرجاء إدخال تفاصيل الطلب','warning');
    const timestamp = nowTimestamp();
    const currentUser = CURRENT_USER;
    if(index=="-1"){
        const newId = orders.length>0?orders[orders.length-1].id+1:1001;
        const newOrder = {id:newId,date,name,phone,details,totalPrice:total,discount:discount,paidAmount:paid,payment,status,employee:currentUser,accountName,accountPhone,history:[{time:timestamp,user:currentUser,note:'إنشاء الطلب'}]};
        orders.push(newOrder);
        Swal.fire('تم الحفظ','تم إضافة الطلب بنجاح','success');
    } else {
        const oldOrder = orders[index]; const changes=[];
        if((oldOrder.totalPrice||0)!==total)changes.push(`السعر: ${oldOrder.totalPrice||0} -> ${total}`);
        if((oldOrder.discount||0)!==discount)changes.push(`الخصم: ${oldOrder.discount||0} -> ${discount}`);
        if((oldOrder.paidAmount||0)!==paid)changes.push(`المدفوع: ${oldOrder.paidAmount||0} -> ${paid}`);
        if((oldOrder.status||'')!==status)changes.push(`الحالة: ${oldOrder.status||'-'} -> ${status}`);
        if((oldOrder.details||'')!==details)changes.push(`تعديل التفاصيل`);
        if((oldOrder.payment||'')!==payment)changes.push(`آلية الدفع: ${oldOrder.payment||'-'} -> ${payment}`);
        if((oldOrder.accountName||'')!==accountName)changes.push(`اسم الحساب: ${oldOrder.accountName||'-'} -> ${accountName||'-'}`);
        if((oldOrder.accountPhone||'')!==accountPhone)changes.push(`رقم الحساب: ${oldOrder.accountPhone||'-'} -> ${accountPhone||'-'}`);
        if(changes.length>0){
            const note = `تعديلات: ${changes.join(' | ')}`;
            orders[index] = {...oldOrder,name,phone,details,totalPrice:total,discount:discount,paidAmount:paid,payment,date,status,accountName,accountPhone,history:[...(oldOrder.history||[]),{time:timestamp,user:currentUser,note}]};
            Swal.fire('تم التحديث','تم تعديل بيانات الطلب','success');
        } else {
            orders[index] = {...oldOrder};
            Swal.fire('تم التحديث','لا توجد تغييرات','info');
        }
    }
    localStorage.setItem(STORAGE_KEY,JSON.stringify(orders));
    renderTable();
    if(orderModal)orderModal.hide();
}

let debounceTimer;
function debouncedRender(){clearTimeout(debounceTimer);debounceTimer=setTimeout(renderTable,300);}

function renderTable(){
    const tbody = getEl('tableBody');
    const noDataMsg = getEl('noDataMsg');
    if(!tbody)return;
    tbody.innerHTML='';
    const searchTerm = getEl('searchInput').value.toLowerCase();
    const statusFilter = getEl('statusFilter').value;
    const filtered = orders.filter(order=>{
        const search = searchTerm;
        let paymentSearch = order.payment.toLowerCase();
        if(order.payment==='بنك'||order.payment==='محفظة'){paymentSearch += ' ' + (order.accountName||'').toLowerCase(); paymentSearch += ' ' + (order.accountPhone||'').toLowerCase();}
        const matchSearch = order.id.toString().toLowerCase().includes(search) || order.date.toLowerCase().includes(search) || order.name.toLowerCase().includes(search) || (order.phone||'').toLowerCase().includes(search) || (order.details||'').toLowerCase().includes(search) || paymentSearch.includes(search);
        const matchStatus = statusFilter==='all' || order.status===statusFilter;
        return matchSearch && matchStatus;
    });
    if(filtered.length===0){ if(noDataMsg)noDataMsg.style.display='block'; } else { if(noDataMsg)noDataMsg.style.display='none';
        filtered.forEach(order=>{
            const originalIndex = orders.indexOf(order);
            const discountVal = order.discount||0;
            const remaining = (order.totalPrice - discountVal) - order.paidAmount;
            let remainingBadge = '';
            if(remaining>0)remainingBadge=`<span class="badge bg-danger text-white">عيله: ${remaining}</span>`;
            else if(remaining<0)remainingBadge=`<span class="badge bg-success text-white">له: ${Math.abs(remaining)}</span>`;
            else remainingBadge=`<span class="badge bg-secondary text-white">خالص</span>`;
            let paymentInfo = `<strong>${order.payment}</strong>`;
            if(order.payment==='بنك'||order.payment==='محفظة'){ if(order.accountName||order.accountPhone){ paymentInfo += `<br><small class="text-muted" style="font-size: 11px;"><i class="fas fa-user-circle"></i> ${order.accountName||'؟'}<br><i class="fas fa-mobile-alt"></i> ${order.accountPhone||'-'}</small>`; } }
            const formattedDetails = order.details.replace(/\n/g,'<br>');
            let statusColor = 'bg-secondary';
            if(order.status.includes('لم يتم الاستلام'))statusColor='bg-warning text-dark';
            else if(order.status.includes('تم الاستلام'))statusColor='bg-success';
            else if(order.status.includes('تصرف فيه'))statusColor='bg-danger';
            const lastLog = order.history && order.history.length>0 ? order.history[order.history.length-1] : null;
            
            const lastUpdateHtml = lastLog 
                ? `<small class="text-muted" style="font-size:10px">${lastLog.note}<br>بواسطة: <strong>${lastLog.user}</strong><br>${lastLog.time}</small>` 
                : '-';

            const adminDeleteBtn = IS_ADMIN 
                ? `<button class="btn btn-sm btn-danger mt-1" onclick="deleteOrder(${order.id}, ${originalIndex})" title="حذف جذري (لا يمكن التراجع)"><i class="fas fa-eraser"></i></button>`
                : '';
                
            const row = `
                <tr>
                    <td><strong>${order.id}</strong></td>
                    <td>${order.date}</td>
                    <td class="fw-bold text-primary">${order.name}</td>
                    <td dir="ltr">${order.phone||'-'}</td>
                    <td class="text-start" style="font-size: 0.9rem; max-width: 300px; line-height: 1.6;">${formattedDetails}</td>
                    <td>${paymentInfo}</td>
                    <td>${order.totalPrice}</td>
                    <td class="text-danger">${discountVal>0?discountVal:'-'}</td>
                    <td class="text-success fw-bold">${order.paidAmount}</td>
                    <td>${remainingBadge}</td>
                    <td>
                        <span class="badge ${statusColor} mb-1">${order.status}</span>
                        <div style="font-size:11px" class="text-muted">${order.employee}</div>
                    </td>
                    <td>${lastUpdateHtml}</td>
                    <td>
                        <div class="d-flex justify-content-center gap-1 flex-column">
                            <button class="btn btn-sm btn-outline-primary" onclick="openModalForEdit(${originalIndex})"><i class="fas fa-pen"></i> تعديل</button>
                            <button class="btn btn-sm btn-outline-info" onclick="openHistory(${originalIndex})"><i class="fas fa-list"></i> السجل</button>
                            ${adminDeleteBtn}
                        </div>
                    </td>
                </tr>
            `;
            tbody.innerHTML += row;
        });
    }
}

function openHistory(index){
    const order = orders[index];
    const body = getEl('historyBody');
    if(!body)return;
    body.innerHTML='';
    if(!order.history||order.history.length===0){ body.innerHTML='<div class="text-center text-muted">لا يوجد سجل.</div>'; }
    else{
        const ul = document.createElement('ul');
        ul.className='list-group list-group-flush';
        [...order.history].reverse().forEach(h=>{
            ul.innerHTML += `<li class="list-group-item bg-light mb-2 border rounded"><div class="d-flex justify-content-between"><strong>${h.user}</strong><span class="text-muted small">${h.time}</span></div><div class="small text-dark mt-1">${h.note}</div></li>`;
        });
        body.appendChild(ul);
    }
    if(historyModal)historyModal.show();
}

function openLastOrder(){ if(orders.length===0) return Swal.fire('فارغ','لا توجد طلبات','info'); openModalForEdit(orders.length-1); }

function logout(){
    Swal.fire({title:'خروج؟',icon:'warning',showCancelButton:true,confirmButtonText:'نعم',cancelButtonText:'إلغاء'}).then(res=>{ if(res.isConfirmed){ localStorage.removeItem('loggedInUser'); window.location.href='login.html'; }});
}

window.openAdminDashboard = function(){
    const loggedInUser = localStorage.getItem('loggedInUser');
    if (loggedInUser === 'admin') {
        window.location.href = ADMIN_DASHBOARD_URL;
    } else {
        Swal.fire('غير مصرح', 'ليس لديك صلاحية الوصول لهذه اللوحة.', 'error');
    }
};

const btnOpenBuilder = getEl('openDetailsPopup');
const btnAddItem = getEl('addItemBtn');
const btnApplyDetails = getEl('applyDetailsBtn');

if(detailsModalEl){
    const style = document.createElement('style');
    style.innerHTML = '#detailsModal .modal-dialog{max-width:900px!important} #popupSubjectsContainer{display:flex;gap:6px;overflow-x:auto;white-space:nowrap} #popupSubjectsContainer .form-check{flex:0 0 auto}';
    document.head.appendChild(style);
}

if(btnOpenBuilder){
    btnOpenBuilder.addEventListener('click',()=>{
        tempItems=[];
        const currentText = getEl('orderDetails').value.trim();
        
        if(currentText){
            const lines = currentText.split('\n');
            lines.forEach(line=>{ 
                line = line.trim();
                if(line === "") return;

                let cleanLine = line.replace(/^\d+-\s*/, '');
                let restoredItem = null;

                if(cleanLine.includes('ورقة') && cleanLine.includes('سعر')){
                    const pagesMatch = cleanLine.match(/(\d+)\s*ورقة/);
                    const priceMatch = cleanLine.match(/سعر\s*([\d\.]+)/);
                    const filesMatch = cleanLine.match(/(\d+)\s*ملفات/);
                    
                    if(pagesMatch && priceMatch){
                        restoredItem = {
                            type: 'other',
                            displayType: 'أخرى',
                            details: cleanLine, 
                            note: '',
                            pages: Number(pagesMatch[1]),
                            pricePerSheet: Number(priceMatch[1]),
                            filesCount: filesMatch ? Number(filesMatch[1]) : 1
                        };
                    }
                }
                else if((cleanLine.includes('حكومة') || cleanLine.includes('وكالة')) && cleanLine.includes('[')){
                    let parts = cleanLine.split(':');
                    let headerPart = parts[0].trim(); 
                    let contentPart = parts.length > 1 ? parts.slice(1).join(':').trim() : cleanLine;

                    const subMatch = contentPart.match(/\[(.*?)\]/);
                    const subjects = subMatch ? subMatch[1].split('،').map(s=>s.trim()).filter(s=>s) : [];
                    
                    if(subjects.length > 0){
                        const typeVal = headerPart.includes('وكالة') ? 'وكالة' : 'حكومة';
                        
                        let grade = '-';
                        const gradeMatch = headerPart.match(/صف\s*(\d+)/);
                        if(gradeMatch) grade = gradeMatch[1];
                        else if(headerPart.includes('11') || headerPart.includes('حادي عشر')) grade = '11';
                        else if(headerPart.includes('tawjihi')) grade = 'tawjihi';

                        let branch = '-';
                        if(headerPart.includes('علمي')) branch = 'علمي';
                        else if(headerPart.includes('أدبي')) branch = 'أدبي';
                        else if(headerPart.includes('شرعي')) branch = 'شرعي';
                        else if(headerPart.includes('صناعي')) branch = 'صناعي';

                        let semester = '-';
                        if(headerPart.includes('فصل أول')) semester = 'فصل أول';
                        if(headerPart.includes('فصل ثاني') || headerPart.includes('فصلين')) semester = 'فصلين';

                        restoredItem = {
                            type: 'standard',
                            displayType: headerPart,
                            details: contentPart,
                            note: '',
                            typeValue: typeVal,
                            grade: grade,
                            branch: branch,
                            semester: semester,
                            subjects: subjects
                        };
                    }
                }
                
                if(!restoredItem){
                    restoredItem = {type:'manual', details:cleanLine, note:''};
                }

                tempItems.push(restoredItem);
            });
        }
        
        renderBuilderTable();
        updateTotalFromTempItems(); 

        if(getEl('popupOrderType')){ 
            getEl('popupOrderType').value=""; 
            getEl('popupOrderType').dispatchEvent(new Event('change')); 
        }
        if(detailsModal) detailsModal.show();
    });
}

if(btnApplyDetails){
    btnApplyDetails.addEventListener('click',()=>{
        if(tempItems.length===0) return Swal.fire('فارغ','القائمة فارغة','info');
        
        updateTotalFromTempItems();
        
        let finalString="";
        tempItems.forEach((item,i)=>{
            
            let cleanDetails = item.details.replace(/^\d+-\s*/, ''); 
            
            if(item.type==='manual'){ 
                finalString += `${i+1}- ${cleanDetails}`; 
            }
            else { 
                let pattern = new RegExp(`^${item.displayType}\s*[:-]?\s*`, 'g');
                let detailsWithoutTitle = cleanDetails.replace(pattern, '');
                
                finalString += `${i+1}- ${item.displayType}: ${detailsWithoutTitle}`; 
                
                if(item.note) finalString += ` (ملاحظة: ${item.note})`; 
            }
            if(i<tempItems.length-1) finalString += "\n";
        });
        if(getEl('orderDetails')) getEl('orderDetails').value = finalString;
        if(detailsModal) detailsModal.hide();
    });
}

const popupOrderType = getEl('popupOrderType');
if(popupOrderType){
    popupOrderType.addEventListener('change',function(){
        const type = this.value;
        const divs = ['popupGradeDiv','popupBranchDiv','popupAgencySemesterDiv','popupOtherDetailsDiv','popupSubjectsDiv'];
        divs.forEach(id=>{ const el=getEl(id); if(el)el.style.display='none'; });
        
        if(type==='حكومة'){ fillGrades('حكومة'); getEl('popupGradeDiv').style.display='block'; getEl('popupSubjectsDiv').style.display='block'; }
        else if(type==='وكالة'){ fillGrades('وكالة'); getEl('popupGradeDiv').style.display='block'; getEl('popupAgencySemesterDiv').style.display='block'; getEl('popupSubjectsDiv').style.display='block'; }
        else if(type==='أخرى'){ getEl('popupOtherDetailsDiv').style.display='block'; }
        const container = getEl('popupSubjectsContainer'); if(container)container.innerHTML='';
    });
}

function fillGrades(type){
    const select = getEl('popupGrade');
    if(!select)return;
    select.innerHTML='<option value="" selected disabled>- اختر الصف -</option>';
    if(type==='وكالة'){ for(let i=1;i<=9;i++) select.innerHTML += `<option value="${i}">الصف ${i}</option>`; }
    else if(type==='حكومة'){ for(let i=1;i<=10;i++) select.innerHTML += `<option value="${i}">الصف ${i}</option>`; select.innerHTML += `<option value="11">الحادي عشر</option><option value="tawjihi">توجيهي</option>`; }
    select.dispatchEvent(new Event('change'));
}

const popupGrade = getEl('popupGrade');
if(popupGrade){
    popupGrade.addEventListener('change',function(){
        const gradeVal = this.value;
        const type = getEl('popupOrderType').value;
        const branchDiv = getEl('popupBranchDiv');
        if(type==='حكومة'&&(gradeVal==='11'||gradeVal==='tawjihi')) branchDiv.style.display='block';
        else if(branchDiv) branchDiv.style.display='none';
        renderSubjects();
    });
}

const popupBranch = getEl('popupBranch');
if(popupBranch) popupBranch.addEventListener('change',renderSubjects);

function renderSubjects(){
    const container = getEl('popupSubjectsContainer');
    const type = getEl('popupOrderType').value;
    const gradeVal = getEl('popupGrade')?getEl('popupGrade').value:'';
    const branch = getEl('popupBranch')?getEl('popupBranch').value:'';
    if(!container||(type!=='حكومة'&&type!=='وكالة'))return;
    let subjects=[];
    if(type==='حكومة'){
        if(['1'].includes(gradeVal)) subjects=['عربي','رياضيات','إنجليزي','تربية وطنية'];
        else if(['2','3','4','5','6','7','8','9'].includes(gradeVal)) subjects=['عربي','رياضيات','إنجليزي','علوم'];
        else if(gradeVal==='10') subjects=['عربي','رياضيات','إنجليزي','فيزياء','كيمياء','أحياء'];
        else if(gradeVal==='11'||gradeVal==='tawjihi'){ if(branch==='علمي') subjects=['رياضيات','فيزياء','كيمياء','أحياء','إنجليزي','عربي','دين','تكنولوجيا']; else subjects=['عربي1','عربي2','إنجليزي','تاريخ','جغرافيا','ثقافة','رياضيات','دين','تكنولوجيا']; }
    }
    if(type==='وكالة'){
        if(['1','2'].includes(gradeVal)) subjects=['عربي','رياضيات','إنجليزي'];
        else if(['3','4','5','6','7','8','9'].includes(gradeVal)) subjects=['عربي','رياضيات','إنجليزي','علوم'];
    }
    subjects.unshift('الكل');
    container.innerHTML='';
    subjects.forEach(sub=>{
        container.innerHTML += `<div class="form-check form-check-inline border rounded p-1 m-1 bg-white"><input class="form-check-input subject-box" type="checkbox" value="${sub}" id="sub_${sub}"><label class="form-check-label" for="sub_${sub}">${sub}</label></div>`;
    });
    const allBox = container.querySelector('.subject-box[value="الكل"]');
    const boxes = container.querySelectorAll('.subject-box');
    if(allBox){
        allBox.addEventListener('change',()=>{ boxes.forEach(b=>{ if(b.value!=='الكل') b.checked=allBox.checked; }); });
    }
    boxes.forEach(b=>{ if(b.value!=='الكل') b.addEventListener('change',()=>{ const others = [...container.querySelectorAll('.subject-box')].filter(x=>x.value!=='الكل'); const allChecked = others.every(x=>x.checked); if(allBox)allBox.checked=allChecked; }); });
}

if(btnAddItem){
btnAddItem.addEventListener('click',()=>{
            const type = getEl('popupOrderType').value;
            if(!type) return Swal.fire('خطأ','اختر نوع الطلب','error');
            
            let detailsTxt='';
            let typeTxt=type;
            let grade = '-';
            let semester = '-';
            let branch = '-';
            let subjects = [];
            
            let otherPages = 0;
            let otherPrice = 0;
            let otherFiles = 0;

            if(type==='حكومة'||type==='وكالة'){
                grade = getEl('popupGrade').value;
                branch = getEl('popupBranchDiv').style.display!=='none' ? getEl('popupBranch').value : '-';
                semester = getEl('popupAgencySemesterDiv').style.display!=='none' ? getEl('popupAgencySemester').value : '-';
                const checkedBoxes = document.querySelectorAll('#popupSubjectsContainer input:checked');
                subjects = Array.from(checkedBoxes).map(cb=>cb.value);
                if(subjects.length===0) return Swal.fire('تنبيه','يجب اختيار مادة','warning');
                if(subjects.includes('الكل')) subjects = Array.from(document.querySelectorAll('#popupSubjectsContainer input')).map(cb=>cb.value).filter(v=>v!=='الكل');

                typeTxt += ` - صف ${grade} ${branch==='-'?'':branch+' '}${semester}`;

                detailsTxt = `[ ${subjects.join('، ')} ]`;
            } else if(type==='أخرى'){
                otherPages = Number(getEl('popupOtherPages').value) || 0;
                otherPrice = Number(getEl('popupOtherPricePerSheet').value) || 0;
                otherFiles = Number(getEl('popupOtherFilesCount').value) || 1;

                if(otherPages <= 0) return Swal.fire('تنبيه','يجب إدخال عدد الأوراق','warning');
                
                detailsTxt = `${otherPages} ورقة (سعر ${formatNumber(otherPrice)}) - ${otherFiles} ملفات`;
            }

            const isEnvelope = getEl('popupEnvelope')&&getEl('popupEnvelope').checked? ' مغلف':'';
            const notes = getEl('popupNotes')?getEl('popupNotes').value:'';

            tempItems.push({
                type: (type==='أخرى' ? 'other' : 'standard'),
                displayType: typeTxt,
                details: detailsTxt + isEnvelope,
                note: notes,
                
                typeValue: type, 
                semester, 
                grade, 
                branch, 
                subjects,

                pages: otherPages,
                pricePerSheet: otherPrice,
                filesCount: otherFiles
            });

            renderBuilderTable();
            document.querySelectorAll('#popupSubjectsContainer input:checked').forEach(cb=>cb.checked=false);
            if(getEl('popupNotes')) getEl('popupNotes').value='';
            if(getEl('popupOtherPages')) getEl('popupOtherPages').value = 1;
            if(getEl('popupOtherPricePerSheet')) getEl('popupOtherPricePerSheet').value = 0;
            if(getEl('popupOtherFilesCount')) getEl('popupOtherFilesCount').value = 1;
            
            updateTotalFromTempItems();
        });
}
function renderBuilderTable(){
    const tbody = getEl('itemsTableBody'); if(!tbody) return; tbody.innerHTML='';
    tempItems.forEach((item,idx)=>{
        let content = '';
        if(item.type==='manual') content = `<span class="text-muted">نص معدل</span>: ${item.details}`;
        else content = `<strong>${item.displayType}</strong>: ${item.details}`;
        tbody.innerHTML += `<tr><td colspan="3" class="text-start">${content} ${item.note?'<br><small class="text-danger">('+item.note+')</small>':''}</td><td><button class="btn btn-sm btn-danger py-0" onclick="removeTempItem(${idx})">×</button></td></tr>`;
    });
}

window.removeTempItem = function(index){ tempItems.splice(index,1); renderBuilderTable(); updateTotalFromTempItems(); };

if(btnApplyDetails){
    btnApplyDetails.addEventListener('click',()=>{
        if(tempItems.length===0) return Swal.fire('فارغ','القائمة فارغة','info');
        updateTotalFromTempItems();
        let finalString="";
        tempItems.forEach((item,i)=>{
            
            let cleanDetails = item.details.replace(/^\d+-\s*/, ''); 
            
            if(item.type==='manual'){ 
                finalString += `${i+1}- ${cleanDetails}`; 
            }
            else { 
                let pattern = new RegExp(`^${item.displayType}\s*[:-]?\s*`, 'g');
                let detailsWithoutTitle = cleanDetails.replace(pattern, '');

                finalString += `${i+1}- ${item.displayType}: ${detailsWithoutTitle}`; 
                
                if(item.note) finalString += ` (ملاحظة: ${item.note})`; 
            }
            if(i<tempItems.length-1) finalString += "\n";
        });
        if(getEl('orderDetails')) getEl('orderDetails').value = finalString;
        if(detailsModal) detailsModal.hide();
    });
}

window.openModalForNew = openModalForNew;
window.openModalForEdit = openModalForEdit;
window.saveData = saveData;
window.openLastOrder = openLastOrder;
window.openHistory = openHistory;
window.logout = logout;
window.debouncedRender = debouncedRender;

function getItemPrice(type, semester, grade, branch, subjects){
    let total = 0;
    subjects.forEach(sub => {
        const row = priceTable.find(r => 
            r.type === type &&
            (type==='وكالة' ? r.semester === semester : true) &&
            r.grade == grade && 
            (grade>='11' || grade==='tawjihi' ? r.branch === branch : true) && 
            r.subject === sub
        );
        if(row) total += row.price;
    });
    return total;
}

function updateTotalFromTempItems(){
    if(priceTable.length===0 && tempItems.some(i=>i.type==='standard')) return;
    let sum = 0;
    
    tempItems.forEach(item=>{
        let itemPrice = 0;
        let isEnvelope = item.details.includes('مغلف');
        
        if(item.type === 'standard'){
            itemPrice = getItemPrice(item.typeValue, item.semester, item.grade, item.branch, item.subjects);
            if(isEnvelope) itemPrice += 1;
        }
        else if(item.type === 'other'){
            itemPrice = item.pages * item.pricePerSheet;
            if(item.filesCount > 1) itemPrice *= item.filesCount;
        }
        item.calculatedPrice = itemPrice;
        sum += itemPrice;
    });
    
    if(getEl('popupTotal')) getEl('popupTotal').value = formatNumber(sum);
    
    const currentDiscount = getDiscountValue();
    const finalTotal = sum - currentDiscount;
    if(getEl('totalPrice')) getEl('totalPrice').value = formatNumber(finalTotal);
    
    const paid = Number(getEl('paidAmount').value) || 0;
    if(getEl('remainingAmount')) getEl('remainingAmount').value = formatNumber(finalTotal - paid);
}
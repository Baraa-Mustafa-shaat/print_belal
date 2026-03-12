const FINANCIAL_URL = 'financial_report.html';
const ORDERS_URL = 'dashbord.html';
const PRINT_URL = 'print_report.html';
const DATA_MANAGEMENT_URL = 'data_management.html';

(function() {
    const currentUser = localStorage.getItem('loggedInUser');
    if (currentUser !== 'admin') {
        Swal.fire({
            icon: 'error',
            title: 'غير مصرح',
            text: 'يجب تسجيل الدخول كمدير للوصول لهذه الصفحة',
            confirmButtonText: 'اذهب لصفحة الدخول'
        }).then(() => {
            window.location.href = 'login.html';
        });
    } else {
        const adminNameElement = document.getElementById('adminName');
        if (adminNameElement) adminNameElement.innerText = currentUser;
    }
})();

function exportToJSON(orders) {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(orders));
    const downloadAnchorNode = document.createElement('a');
    const timestamp = new Date().toISOString().slice(0, 10);
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `AbuHusni_Orders_Backup_${timestamp}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    Swal.fire('نجاح', 'تم تنزيل النسخة الاحتياطية بصيغة JSON.', 'success');
}

function exportToExcel(orders) {
    const worksheetData = orders.map(o => ({
        'ID': o.id,
        'التاريخ': o.date,
        'العميل': o.name,
        'الجوال': o.phone,
        'التفاصيل': o.details,
        'الإجمالي بعد الخصم': (Number(o.totalPrice || 0) - Number(o.discount || 0)),
        'المدفوع': o.paidAmount,
        'الباقي': (Number(o.totalPrice || 0) - Number(o.discount || 0)) - o.paidAmount,
        'آلية الدفع': o.payment,
        'صاحب الحساب': o.accountName || '',
        'جوال الحساب': o.accountPhone || '',
        'الحالة': o.status,
        'الموظف': o.employee
    }));

    const ws = XLSX.utils.json_to_sheet(worksheetData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "الطلبات");
    const timestamp = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `AbuHusni_Orders_Report_${timestamp}.xlsx`);
    Swal.fire('نجاح', 'تم تنزيل البيانات بصيغة Excel.', 'success');
}

document.addEventListener('DOMContentLoaded', () => {
    const financialReportModalElement = document.getElementById('financialReportModal');
    if (!financialReportModalElement) return;
    const reportModal = new bootstrap.Modal(financialReportModalElement);

    document.getElementById('ordersViewBtn').addEventListener('click', () => window.location.href = ORDERS_URL);
    document.getElementById('printReportBtn').addEventListener('click', () => window.location.href = PRINT_URL);
    document.getElementById('financialReportBtn').addEventListener('click', () => reportModal.show());

    document.getElementById('exportDataBtn').addEventListener('click', () => {
        Swal.fire({
            title: 'اختر صيغة التصدير',
            icon: 'info',
            html: 'يرجى اختيار الصيغة التي تريد تصدير بيانات الطلبات بها:',
            showDenyButton: false,
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-file-excel"></i> Excel/CSV',
            cancelButtonText: '<i class="fas fa-code"></i> JSON',
            reverseButtons: true
        }).then((result) => {
            const orders = JSON.parse(localStorage.getItem('ordersDB_v3')) || [];
            if (orders.length === 0) {
                Swal.fire('تحذير', 'لا توجد بيانات للتصدير!', 'warning');
                return;
            }
            if (result.isConfirmed) exportToExcel(orders);
            else if (result.dismiss === Swal.DismissReason.cancel) exportToJSON(orders);
        });
    });

    document.getElementById('clearAllDataBtn').addEventListener('click', () => {
        Swal.fire({
            title: 'هل أنت متأكد؟',
            html: 'سيتم حذف جميع طلبات الطباعة بشكل نهائي.',
            icon: 'error',
            showCancelButton: true,
            confirmButtonColor: '#dc3545',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'نعم، احذف كل شيء!',
            cancelButtonText: 'إلغاء'
        }).then((result) => {
            if (result.isConfirmed) {
                localStorage.removeItem('ordersDB_v3');
                Swal.fire('نجاح!', 'تم حذف جميع بيانات الطلبات.', 'success').then(() => {
                    window.location.reload();
                });
            }
        });
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
        Swal.fire({
            title: 'تأكيد تسجيل الخروج',
            text: "هل أنت متأكد من رغبتك في تسجيل الخروج؟",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#dc3545',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'نعم، تسجيل الخروج',
            cancelButtonText: 'إلغاء'
        }).then(res => {
            if (res.isConfirmed) {
                localStorage.removeItem('loggedInUser');
                window.location.href = 'login.html';
            }
        });
    });

    document.getElementById('generateReportBtn').onclick = function() {
        const raw = localStorage.getItem('ordersDB_v3');
        if (!raw) {
            Swal.fire('خطأ', 'لا يوجد بيانات مخزنة', 'error');
            return;
        }

        const orders = JSON.parse(raw);

        const startDateValue = document.getElementById('startDate').value;
        const endDateValue = document.getElementById('endDate').value;

        if (!startDateValue || !endDateValue) {
            Swal.fire('خطأ', 'الرجاء اختيار التاريخين', 'error');
            return;
        }

        const start = new Date(startDateValue);
        const end = new Date(endDateValue);
        end.setHours(23, 59, 59, 999);

        const filtered = orders.filter(o => {
            const d = new Date(o.date);
            return d >= start && d <= end;
        });

        let cashTotal = 0;
        let bankTotal = 0;
        let walletTotal = 0;
        let debtTotal = 0;

        const debts = [];
        const cashPayments = [];
        const bankTransfers = [];
        const walletTransfers = [];

        filtered.forEach(o => {
            const price = Number(o.totalPrice || 0) - Number(o.discount || 0);
            const paid = Number(o.paidAmount || 0);
            const remaining = price - paid;

            if (remaining > 0) {
                debtTotal += remaining;
                debts.push({
                    name: o.name,
                    payment: o.payment,
                    remaining,
                    date: o.date
                });
            }

            if (o.payment === 'كاش') {
                cashTotal += paid;
                cashPayments.push({
                    name: o.name,
                    paid,
                    remaining,
                    date: o.date
                });
            } else if (o.payment === 'محفظة') {
                walletTotal += paid;
                walletTransfers.push({
                    name: o.name,
                    phone: o.phone || 'غير متوفر',
                    paid,
                    date: o.date
                });
            } else if (o.payment === 'بنك') {
                bankTotal += paid;
                bankTransfers.push({
                    name: o.name,
                    phone: o.phone || 'غير متوفر',
                    paid,
                    date: o.date
                });
            }
        });

        document.getElementById('cashIncome').textContent = cashTotal.toFixed(2) + ' ₪';
        document.getElementById('appIncome').textContent = bankTotal.toFixed(2) + ' ₪';
        document.getElementById('walletIncome').textContent = walletTotal.toFixed(2) + ' ₪';
        document.getElementById('debtTotal').textContent = debtTotal.toFixed(2) + ' ₪';

        document.getElementById('reportResult').classList.remove('d-none');

        document.getElementById('debtTotal').onclick = () =>
            showDetailedReport('تفاصيل الديون', debts, ['اسم العميل', 'آلية الدفع', 'المتبقي', 'تاريخ الطلب'], d =>
                [d.name, d.payment, `${d.remaining.toFixed(2)} ₪`, d.date]);

        document.getElementById('cashIncome').onclick = () =>
            showDetailedReport('تفاصيل الدخل النقدي (كاش)', cashPayments, ['اسم العميل', 'المدفوع نقداً', 'المتبقي', 'تاريخ الطلب'], p =>
                [p.name, `${p.paid.toFixed(2)} ₪`, `${p.remaining.toFixed(2)} ₪`, p.date]);

        document.getElementById('appIncome').onclick = () =>
            showDetailedReport('تفاصيل الدخل البنكي', bankTransfers, ['اسم العميل', 'رقم الجوال', 'المبلغ المحوّل', 'تاريخ الطلب'], b =>
                [b.name, b.phone, `${b.paid.toFixed(2)} ₪`, b.date]);

        document.getElementById('walletIncome').onclick = () =>
            showDetailedReport('تفاصيل دخل المحفظة', walletTransfers, ['اسم العميل', 'رقم الجوال', 'المبلغ المحوّل', 'تاريخ الطلب'], w =>
                [w.name, w.phone, `${w.paid.toFixed(2)} ₪`, w.date]);
    };
});

function showDetailedReport(title, data, headers, rowMapper) {
    if (data.length === 0) {
        Swal.fire('معلومات', `لا توجد ${title.split(' ')[1]} في هذه الفترة.`, 'info');
        return;
    }

    let html = `
        <table class="table table-bordered table-striped text-center small-text">
            <thead>
                <tr>
                    ${headers.map(h => `<th>${h}</th>`).join('')}
                </tr>
            </thead>
            <tbody>
    `;

    data.forEach(item => {
        const row = rowMapper(item);
        html += `
            <tr>
                ${row.map(cell => `<td>${cell}</td>`).join('')}
            </tr>
        `;
    });

    html += '</tbody></table>';

    Swal.fire({
        title: title,
        html: html,
        width: '800px',
        confirmButtonText: 'إغلاق',
        customClass: { container: 'swal-wide' }
    });
}

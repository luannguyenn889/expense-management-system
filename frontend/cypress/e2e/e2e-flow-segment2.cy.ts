export {};

const setupAuth = (win: Window) => {
  win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
  win.sessionStorage.setItem('expense-management-user-full-name', 'Trần Minh Vương');
  win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
  win.sessionStorage.setItem('expense-management-user-email', 'vuong@gmail.com');
  win.sessionStorage.setItem('expense-management-user-role', 'USER');
};

interface MockWallet {
  walletId: number;
  walletName: string;
  balance: number;
  walletType: 'CASH' | 'BANK_ACCOUNT' | 'MOMO';
  isActive: boolean;
}

interface MockCategory {
  categoryId: number;
  userId: number | null;
  categoryName: string;
  categoryType: 'INCOME' | 'EXPENSE';
  isActive: boolean;
}

interface MockTransaction {
  transactionId: number;
  walletId: number;
  walletName: string;
  destinationWalletId: number | null;
  destinationWalletName: string | null;
  categoryId: number | null;
  categoryName: string | null;
  transactionType: 'INCOME' | 'EXPENSE' | 'TRANSFER';
  amount: number;
  transactionDate: string;
  note: string | null;
}

const SRC_SELECT = '.transfer-card select[formControlName="sourceWalletId"]';
const DST_SELECT = '.transfer-card select[formControlName="destinationWalletId"]';
const TF_AMOUNT = '.transfer-card .amount-input input';
const TF_NOTE = '.transfer-card input[formControlName="note"]';

const MODAL_AMOUNT = '.modal-card input[formControlName="amount"]';
const MODAL_CATEGORY = '.modal-card select[formControlName="categoryId"]';
const MODAL_NOTE = '.modal-card input[formControlName="note"]';

const FL_WALLET = '.filter-grid select[formControlName="walletId"]';
const FL_TYPE = '.filter-grid select[formControlName="transactionType"]';
const FL_KEYWORD = '.filter-grid input[formControlName="keyword"]';

describe('CNTT46-65 - Luồng E2E tổng hợp Đoạn 2', () => {
  let wallets: MockWallet[];
  let categories: MockCategory[];
  let transactions: MockTransaction[];
  let nextTxId: number;
  let nextCatId: number;

  const setupStatefulBackend = () => {
    wallets = [
      { walletId: 1, walletName: 'Tiền mặt', balance: 1500000, walletType: 'CASH', isActive: true },
      { walletId: 2, walletName: 'Vietcombank', balance: 5000000, walletType: 'BANK_ACCOUNT', isActive: true },
    ];

    categories = [
      { categoryId: 10, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
      { categoryId: 20, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
      { categoryId: 21, userId: 1, categoryName: 'Đi lại', categoryType: 'EXPENSE', isActive: true },
    ];

    transactions = [
      {
        transactionId: 1,
        walletId: 1,
        walletName: 'Tiền mặt',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 20,
        categoryName: 'Ăn uống',
        transactionType: 'EXPENSE',
        amount: 100000,
        transactionDate: '2026-12-08T12:00:00',
        note: 'Bữa trưa',
      },
    ];

    nextTxId = 10;
    nextCatId = 30;

    cy.intercept('GET', '**/api/v1/wallets', (req) => {
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: wallets } });
    }).as('getWallets');

    cy.intercept('GET', '**/api/v1/categories*', (req) => {
      const type = req.query['type'];
      const filtered = type
        ? categories.filter((c) => c.categoryType === type)
        : categories;
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: filtered } });
    }).as('getCategories');

    cy.intercept('POST', '**/api/v1/categories', (req) => {
      const created: MockCategory = {
        categoryId: nextCatId++,
        userId: 1,
        categoryName: String(req.body.categoryName),
        categoryType: req.body.categoryType,
        isActive: true,
      };
      categories = [...categories, created];
      req.reply({ statusCode: 201, body: { code: 201, message: 'Tạo danh mục thành công', data: created } });
    }).as('createCategory');

    cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
      const totalIncome = transactions
        .filter((t) => t.transactionType === 'INCOME')
        .reduce((s, t) => s + t.amount, 0);
      const totalExpense = transactions
        .filter((t) => t.transactionType === 'EXPENSE')
        .reduce((s, t) => s + t.amount, 0);
      const totalWalletBalance = wallets
        .filter((w) => w.isActive)
        .reduce((s, w) => s + w.balance, 0);

      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            userId: 1,
            fromDate: '2026-12-01T00:00:00',
            toDate: '2026-12-31T23:59:59',
            totalIncome,
            totalExpense,
            netBalance: totalIncome - totalExpense,
            totalWalletBalance,
            transactionCount: transactions.length,
            categoryBreakdown: [],
          },
        },
      });
    }).as('getSummary');

    cy.intercept('GET', /\/api\/v1\/transactions(\?.*)?$/, (req) => {
      const walletId = req.query['walletId'] ? Number(req.query['walletId']) : null;
      const categoryId = req.query['categoryId'] ? Number(req.query['categoryId']) : null;
      const type = typeof req.query['transactionType'] === 'string' ? req.query['transactionType'] : null;
      const keyword = typeof req.query['keyword'] === 'string' ? req.query['keyword'].toLowerCase() : null;

      let filtered = [...transactions];
      if (walletId) {
        filtered = filtered.filter((t) => t.walletId === walletId || t.destinationWalletId === walletId);
      }
      if (categoryId) {
        filtered = filtered.filter((t) => t.categoryId === categoryId);
      }
      if (type) {
        filtered = filtered.filter((t) => t.transactionType === type);
      }
      if (keyword) {
        filtered = filtered.filter(
          (t) =>
            (t.note && t.note.toLowerCase().includes(keyword)) ||
            (t.categoryName && t.categoryName.toLowerCase().includes(keyword)),
        );
      }

      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: filtered,
            page: 0,
            size: 10,
            totalElements: filtered.length,
            totalPages: 1,
          },
        },
      });
    }).as('getTransactions');

    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      const wallet = wallets.find((w) => w.walletId === req.body.walletId)!;
      const cat = categories.find((c) => c.categoryId === req.body.categoryId) ?? null;
      wallet.balance += Number(req.body.amount);

      const created: MockTransaction = {
        transactionId: nextTxId++,
        walletId: wallet.walletId,
        walletName: wallet.walletName,
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: cat?.categoryId ?? null,
        categoryName: cat?.categoryName ?? null,
        transactionType: 'INCOME',
        amount: Number(req.body.amount),
        transactionDate: '2026-12-10T10:00:00',
        note: req.body.note ?? null,
      };
      transactions = [created, ...transactions];
      req.reply({ statusCode: 201, body: { code: 201, message: 'OK', data: created } });
    }).as('deposit');

    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      const source = wallets.find((w) => w.walletId === req.body.sourceWalletId)!;
      const dest = wallets.find((w) => w.walletId === req.body.destinationWalletId)!;
      const amount = Number(req.body.amount);
      source.balance -= amount;
      dest.balance += amount;

      const created: MockTransaction = {
        transactionId: nextTxId++,
        walletId: source.walletId,
        walletName: source.walletName,
        destinationWalletId: dest.walletId,
        destinationWalletName: dest.walletName,
        categoryId: null,
        categoryName: null,
        transactionType: 'TRANSFER',
        amount,
        transactionDate: '2026-12-10T11:00:00',
        note: req.body.note ?? null,
      };
      transactions = [created, ...transactions];
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'OK',
          data: {
            transaction: created,
            sourceWalletId: source.walletId,
            sourceWalletName: source.walletName,
            sourceWalletBalance: source.balance,
            destinationWalletId: dest.walletId,
            destinationWalletName: dest.walletName,
            destinationWalletBalance: dest.balance,
          },
        },
      });
    }).as('transfer');

    cy.intercept('PUT', /\/api\/v1\/transactions\/\d+$/, (req) => {
      const id = Number(req.url.split('/').pop());
      const target = transactions.find((t) => t.transactionId === id)!;
      const newAmount = Number(req.body.amount);
      const diff = newAmount - target.amount;

      if (target.transactionType === 'INCOME') {
        const w = wallets.find((item) => item.walletId === target.walletId)!;
        w.balance += diff;
      } else if (target.transactionType === 'EXPENSE') {
        const w = wallets.find((item) => item.walletId === target.walletId)!;
        w.balance -= diff;
      } else if (target.transactionType === 'TRANSFER') {
        const src = wallets.find((item) => item.walletId === target.walletId)!;
        const dst = wallets.find((item) => item.walletId === target.destinationWalletId)!;
        src.balance -= diff;
        dst.balance += diff;
      }

      const cat = categories.find((c) => c.categoryId === req.body.categoryId);
      target.amount = newAmount;
      target.categoryId = cat ? cat.categoryId : target.categoryId;
      target.categoryName = cat ? cat.categoryName : target.categoryName;
      target.transactionDate = req.body.transactionDate;
      target.note = req.body.note ?? null;

      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: target } });
    }).as('updateTransaction');
  };

  beforeEach(() => {
    setupStatefulBackend();
  });

  it('TC_E2E2_01: Nạp tiền trên /transactions và kiểm tra tổng số dư tăng tương ứng trên /dashboard', () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getCategories', '@getTransactions']);

    cy.contains('.heading-actions button.primary-btn', 'Nạp tiền vào ví').click();
    cy.get(MODAL_AMOUNT).clear().type('2000000');
    cy.get(MODAL_CATEGORY).select(1);
    cy.get(MODAL_NOTE).type('Nạp thêm tiền mặt');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@deposit');
    cy.wait('@getTransactions');
    cy.get('.tx-item').first().should('contain.text', 'Lương').and('contain.text', '2.000.000');

    cy.visit('/dashboard', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');
    cy.get('.balance-card .summary-value').should('contain.text', '8.500.000');
  });

  it('TC_E2E2_02: Đi từ /transactions sang /wallets, chuyển 500.000 và xác nhận tổng tài sản trên /dashboard bảo toàn', () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTransactions');

    cy.contains('a.secondary-link', 'Chuyển tiền ví').click();
    cy.url().should('include', '/wallets');
    cy.wait('@getWallets');

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(TF_AMOUNT).type('500000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transfer');
    cy.wait('@getWallets');
    cy.contains('.wallet-item', 'Tiền mặt').should('contain.text', '1.000.000');
    cy.contains('.wallet-item', 'Vietcombank').should('contain.text', '5.500.000');

    cy.visit('/dashboard', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');
    cy.get('.balance-card .summary-value').should('contain.text', '6.500.000');
  });

  it('TC_E2E2_03: Chuyển tiền trên /wallets rồi sang /transactions lọc loại TRANSFER thấy đúng giao dịch vừa tạo', () => {
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(TF_AMOUNT).type('300000');
    cy.get(TF_NOTE).type('Chuyển tiết kiệm');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();
    cy.wait('@transfer');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTransactions');

    cy.get(FL_TYPE).select('TRANSFER');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();
    cy.wait('@getTransactions');

    cy.get('.tx-item').should('have.length', 1);
    cy.get('.tx-item').first().should('contain.text', 'Tiền mặt → Vietcombank').and('contain.text', '300.000');
  });

  it('TC_E2E2_04: Nạp tiền rồi sửa tăng số tiền giao dịch đó -> kiểm tra số dư ví trên /wallets cập nhật đúng', () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTransactions');

    cy.contains('.heading-actions button.primary-btn', 'Nạp tiền vào ví').click();
    cy.get(MODAL_AMOUNT).clear().type('1000000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();
    cy.wait('@deposit');
    cy.wait('@getTransactions');

    cy.get('.tx-item').first().find('button.edit-btn').click();
    cy.get(MODAL_AMOUNT).clear().type('1500000');
    cy.get(MODAL_NOTE).clear().type('Đã điều chỉnh số tiền nạp');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();
    cy.wait('@updateTransaction');
    cy.wait('@getWallets');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');
    cy.contains('.wallet-item', 'Tiền mặt').should('contain.text', '3.000.000');
  });

  it('TC_E2E2_05: Lọc kết hợp theo ví + loại + từ khóa -> sửa giao dịch -> bấm Đặt lại khôi phục danh sách đầy đủ', () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTransactions');

    cy.get(FL_WALLET).select(1);
    cy.get(FL_TYPE).select('EXPENSE');
    cy.get(FL_KEYWORD).type('Bữa trưa');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();
    cy.wait('@getTransactions');

    cy.get('.tx-item').should('have.length', 1);
    cy.get('button[aria-label="Sửa giao dịch 1"]').click();
    cy.get(MODAL_NOTE).clear().type('Cơm trưa đặc biệt');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();
    cy.wait('@updateTransaction');

    cy.contains('.filter-actions button.secondary-btn', 'Đặt lại').click();
    cy.wait('@getTransactions');
    cy.get(FL_KEYWORD).should('have.value', '');
    cy.get('.tx-item').first().should('contain.text', 'Cơm trưa đặc biệt');
  });

  it('TC_E2E2_06: Nạp thêm tiền và chỉnh tăng chi tiêu -> kiểm tra FinancialSummaryDTO phản ánh chính xác', () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTransactions');

    cy.contains('.heading-actions button.primary-btn', 'Nạp tiền vào ví').click();
    cy.get(MODAL_AMOUNT).clear().type('4000000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();
    cy.wait('@deposit');
    cy.wait('@getTransactions');

    cy.get('button[aria-label="Sửa giao dịch 1"]').click();
    cy.get(MODAL_AMOUNT).clear().type('250000');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();
    cy.wait('@updateTransaction');

    cy.window()
      .then(async (win) => {
        const res = await win.fetch('/api/v1/transactions/summary', {
          headers: { Authorization: 'Bearer mock-jwt-token-12345' },
        });
        return res.json();
      })
      .then((summaryRes) => {
        expect(summaryRes.data.totalIncome).to.equal(4000000);
        expect(summaryRes.data.totalExpense).to.equal(250000);
        expect(summaryRes.data.netBalance).to.equal(3750000);
        expect(summaryRes.data.totalWalletBalance).to.equal(10350000);
      });
  });

  it('TC_E2E2_07: Tạo danh mục INCOME mới trên /categories -> sang /transactions nạp tiền bằng danh mục vừa tạo', () => {
    cy.visit('/categories', { onBeforeLoad: setupAuth });
    cy.wait('@getCategories');

    cy.get('form.category-form input[formControlName="categoryName"]').first().type('Bán đồ cũ');
    cy.get('#category-type').select('INCOME');
    cy.contains('form.category-form button.submit-button', 'Tạo danh mục').click();
    cy.wait('@createCategory');

    cy.contains('a.back-action', 'Sổ giao dịch').click();
    cy.url().should('include', '/transactions');
    cy.wait(['@getCategories', '@getTransactions']);

    cy.contains('.heading-actions button.primary-btn', 'Nạp tiền vào ví').click();
    cy.get(MODAL_CATEGORY).should('contain.text', 'Bán đồ cũ');
    cy.get(MODAL_AMOUNT).clear().type('450000');
    cy.get(MODAL_CATEGORY).select(2);
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@deposit');
    cy.wait('@getTransactions');
    cy.get('.tx-item').first().should('contain.text', 'Bán đồ cũ').and('contain.text', '450.000');
  });

  it('TC_E2E2_08: Chuyển tiền rồi chỉnh sửa tăng số tiền TRANSFER trên /transactions -> số dư 2 ví trên /wallets cập nhật theo', () => {
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(TF_AMOUNT).type('200000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();
    cy.wait('@transfer');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTransactions');

    cy.get('.tx-item').first().find('button.edit-btn').click();
    cy.get(MODAL_CATEGORY).should('not.exist');
    cy.get(MODAL_AMOUNT).clear().type('500000');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();
    cy.wait('@updateTransaction');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');
    cy.contains('.wallet-item', 'Tiền mặt').should('contain.text', '1.000.000');
    cy.contains('.wallet-item', 'Vietcombank').should('contain.text', '5.500.000');
  });

  it('TC_E2E2_09: Gặp lỗi 500 khi tải Sổ giao dịch -> bấm Thử lại khôi phục danh sách và lọc bình thường', () => {
    let firstLoad = true;
    cy.intercept('GET', /\/api\/v1\/transactions(\?.*)?$/, (req) => {
      if (firstLoad) {
        firstLoad = false;
        req.reply({
          statusCode: 500,
          body: { code: 500, message: 'Mất kết nối máy chủ giao dịch', data: null },
        });
        return;
      }
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: { items: transactions, page: 0, size: 10, totalElements: 1, totalPages: 1 },
        },
      });
    }).as('getTxFlaky');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTxFlaky');

    cy.get('.state-box.error-text').should('contain.text', 'Mất kết nối máy chủ giao dịch');
    cy.contains('.state-box button.secondary-btn', 'Thử lại').click();
    cy.wait('@getTxFlaky');

    cy.get('.tx-item').should('have.length', 1);
  });

  it('TC_E2E2_10: Hết phiên đăng nhập (401) khi chuyển tiền tự động xóa session và điều hướng về /login', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 401,
      body: { code: 401, message: 'Token hết hạn', data: null },
    }).as('transfer401');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(TF_AMOUNT).type('100000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transfer401');
    cy.url().should('include', '/login');
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem('expense-management-token')).to.be.null;
    });
  });
});

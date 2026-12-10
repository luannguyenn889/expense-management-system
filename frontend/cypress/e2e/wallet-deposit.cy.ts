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

const createWallets = (): MockWallet[] => [
  { walletId: 1, walletName: 'Tiền mặt', balance: 1000000, walletType: 'CASH', isActive: true },
  { walletId: 2, walletName: 'Vietcombank', balance: 5000000, walletType: 'BANK_ACCOUNT', isActive: true },
  { walletId: 3, walletName: 'Ví cũ đã ngưng', balance: 200000, walletType: 'CASH', isActive: false },
];

const createCategories = (): MockCategory[] => [
  { categoryId: 10, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
  { categoryId: 11, userId: 1, categoryName: 'Thưởng dự án', categoryType: 'INCOME', isActive: true },
  { categoryId: 12, userId: 1, categoryName: 'Thu nhập đã ẩn', categoryType: 'INCOME', isActive: false },
  { categoryId: 20, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
];

const createInitialTransactions = (): MockTransaction[] => [
  {
    transactionId: 1,
    walletId: 1,
    walletName: 'Tiền mặt',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 20,
    categoryName: 'Ăn uống',
    transactionType: 'EXPENSE',
    amount: 50000,
    transactionDate: '2026-12-09T12:00:00',
    note: 'Cơm trưa',
  },
];

const DP_WALLET = '.modal-card select[formControlName="walletId"]';
const DP_AMOUNT = '.modal-card input[formControlName="amount"]';
const DP_CATEGORY = '.modal-card select[formControlName="categoryId"]';
const DP_NOTE = '.modal-card input[formControlName="note"]';

describe('CNTT46-65 - Nạp thêm tiền vào ví (/transactions)', () => {
  let wallets: MockWallet[];
  let categories: MockCategory[];
  let transactions: MockTransaction[];

  beforeEach(() => {
    wallets = createWallets();
    categories = createCategories();
    transactions = createInitialTransactions();

    cy.intercept('GET', '**/api/v1/wallets', (req) => {
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: wallets },
      });
    }).as('getWallets');

    cy.intercept('GET', '**/api/v1/categories*', (req) => {
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: categories },
      });
    }).as('getCategories');

    cy.intercept('GET', '**/api/v1/transactions*', (req) => {
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: transactions,
            page: 0,
            size: 10,
            totalElements: transactions.length,
            totalPages: 1,
          },
        },
      });
    }).as('getTransactions');
  });

  const openDepositModal = () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getCategories', '@getTransactions']);
    cy.contains('.heading-actions button.primary-btn', 'Nạp tiền vào ví').click();
    cy.get('#deposit-modal-title').should('be.visible').and('contain.text', 'Nạp tiền vào ví');
  };

  it('TC_DP_01: Mở modal Nạp tiền vào ví khi bấm nút ở đầu trang Sổ giao dịch', () => {
    openDepositModal();

    cy.get(DP_WALLET).should('be.visible');
    cy.get(DP_AMOUNT).should('be.visible');
    cy.get(DP_CATEGORY).should('be.visible');
    cy.get(DP_NOTE).should('be.visible');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').should('be.visible');
  });

  it('TC_DP_02: Tự động chọn sẵn ví hoạt động đầu tiên và mặc định danh mục Nạp tiền', () => {
    openDepositModal();

    cy.get(`${DP_WALLET} option:selected`).should('contain.text', 'Tiền mặt');
    cy.get(`${DP_CATEGORY} option:selected`).should('contain.text', 'Mặc định (Nạp tiền)');
  });

  it('TC_DP_03: Dropdown ví nhận nạp tiền chỉ liệt kê ví đang hoạt động, ẩn ví ngừng hoạt động', () => {
    openDepositModal();

    cy.get(`${DP_WALLET} option`).should('have.length', 3);
    cy.get(DP_WALLET).should('contain.text', 'Tiền mặt');
    cy.get(DP_WALLET).should('contain.text', 'Vietcombank');
    cy.get(DP_WALLET).should('not.contain.text', 'Ví cũ đã ngưng');
  });

  it('TC_DP_04: Dropdown danh mục chỉ hiển thị danh mục INCOME, không chứa danh mục EXPENSE', () => {
    openDepositModal();

    cy.get(DP_CATEGORY).should('contain.text', 'Lương');
    cy.get(DP_CATEGORY).should('contain.text', 'Thưởng dự án');
    cy.get(DP_CATEGORY).should('not.contain.text', 'Ăn uống');
  });

  it('TC_DP_05: Danh mục INCOME đã ngừng hoạt động không xuất hiện trong modal nạp tiền', () => {
    openDepositModal();

    cy.get(DP_CATEGORY).should('not.contain.text', 'Thu nhập đã ẩn');
  });

  it('TC_DP_06: Hiển thị lỗi validation khi số tiền nạp <= 0 hoặc bỏ trống', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit').as('depositRequest');
    openDepositModal();

    cy.get(DP_AMOUNT).clear();
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();
    cy.get('.modal-card small.error-text').should('contain.text', 'Số tiền nạp phải lớn hơn 0.');

    cy.get(DP_AMOUNT).type('0');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();
    cy.get('.modal-card small.error-text').should('contain.text', 'Số tiền nạp phải lớn hơn 0.');
    cy.get('@depositRequest.all').should('have.length', 0);
  });

  it('TC_DP_07: Nạp số tiền lớn (50.000.000) gửi đúng giá trị số lên Backend', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      expect(req.body.amount).to.equal(50000000);
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'OK', data: transactions[0] },
      });
    }).as('depositLarge');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('50000000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositLarge');
  });

  it('TC_DP_08: Nạp tiền giữ nguyên danh mục mặc định thì payload lược bỏ categoryId', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      expect(req.body.walletId).to.equal(1);
      expect(req.body.categoryId).to.be.undefined;
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'OK', data: transactions[0] },
      });
    }).as('depositDefaultCategory');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('300000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositDefaultCategory');
    cy.get('.feedback-banner.feedback-success').should('be.visible');
  });

  it('TC_DP_09: Chọn danh mục INCOME cụ thể thì gửi đúng categoryId lên API nạp tiền', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      expect(req.body.categoryId).to.equal(10);
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'OK', data: transactions[0] },
      });
    }).as('depositWithCategory');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('2000000');
    cy.get(DP_CATEGORY).select(1);
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositWithCategory');
  });

  it('TC_DP_10: Tự động trim khoảng trắng đầu cuối của ghi chú nạp tiền', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      expect(req.body.note).to.equal('Nạp tiền tháng 12');
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'OK', data: transactions[0] },
      });
    }).as('depositTrimNote');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('500000');
    cy.get(DP_NOTE).type('   Nạp tiền tháng 12   ');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositTrimNote');
  });

  it('TC_DP_11: Nạp tiền không nhập ghi chú thì gửi note: undefined và vẫn thành công', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      expect(req.body.note).to.be.undefined;
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'OK', data: transactions[0] },
      });
    }).as('depositNoNote');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('150000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositNoNote');
  });

  it('TC_DP_12: Không cho gửi API khi ghi chú nạp tiền vượt quá 500 ký tự', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit').as('depositTooLongNote');
    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.get(DP_NOTE).invoke('val', 'N'.repeat(501)).trigger('input');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.get('#deposit-modal-title').should('be.visible');
    cy.get('@depositTooLongNote.all').should('have.length', 0);
  });

  it('TC_DP_13: Bấm Hủy trong modal nạp tiền sẽ đóng modal và không gọi API', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit').as('depositCancel');
    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('250000');
    cy.contains('.modal-actions button.secondary-btn', 'Hủy').click();

    cy.get('#deposit-modal-title').should('not.exist');
    cy.get('@depositCancel.all').should('have.length', 0);
  });

  it('TC_DP_14: Nạp tiền thành công đóng modal, hiện thông báo và tải lại ví + lịch sử', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      const created: MockTransaction = {
        transactionId: 99,
        walletId: 2,
        walletName: 'Vietcombank',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 10,
        categoryName: 'Lương',
        transactionType: 'INCOME',
        amount: 3000000,
        transactionDate: '2026-12-10T11:30:00',
        note: 'Lương tháng 12',
      };
      transactions = [created, ...transactions];
      wallets = wallets.map((w) => (w.walletId === 2 ? { ...w, balance: 8000000 } : w));
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'Nạp tiền vào ví thành công', data: created },
      });
    }).as('depositSuccess');

    openDepositModal();

    cy.get(DP_WALLET).select(2);
    cy.get(DP_AMOUNT).clear().type('3000000');
    cy.get(DP_CATEGORY).select(1);
    cy.get(DP_NOTE).type('Lương tháng 12');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositSuccess');
    cy.wait('@getWallets');
    cy.wait('@getTransactions');

    cy.get('#deposit-modal-title').should('not.exist');
    cy.get('.feedback-banner.feedback-success')
      .should('be.visible')
      .and('contain.text', '3.000.000')
      .and('contain.text', 'Vietcombank');
  });

  it('TC_DP_15: Giao dịch nạp tiền vừa tạo hiển thị ở đầu lịch sử với badge Thu nhập và dấu +', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      const created: MockTransaction = {
        transactionId: 100,
        walletId: 1,
        walletName: 'Tiền mặt',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 11,
        categoryName: 'Thưởng dự án',
        transactionType: 'INCOME',
        amount: 750000,
        transactionDate: '2026-12-10T14:00:00',
        note: 'Thưởng sprint',
      };
      transactions = [created, ...transactions];
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'OK', data: created },
      });
    }).as('depositDisplayCheck');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('750000');
    cy.get(DP_CATEGORY).select(2);
    cy.get(DP_NOTE).type('Thưởng sprint');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositDisplayCheck');
    cy.wait('@getTransactions');

    cy.get('.tx-item').first().within(() => {
      cy.get('strong').should('contain.text', 'Thưởng dự án');
      cy.get('.type-pill').should('contain.text', 'Thu nhập');
      cy.get('.tx-amount.amount-income').should('contain.text', '+').and('contain.text', '750.000');
    });
  });

  it('TC_DP_16: Đính kèm header Authorization Bearer token khi gọi POST /api/v1/transactions/deposit', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      expect(req.headers.authorization).to.equal('Bearer mock-jwt-token-12345');
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'OK', data: transactions[0] },
      });
    }).as('depositAuthHeader');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositAuthHeader');
  });

  it('TC_DP_17: Vô hiệu hóa nút xác nhận và hiện chữ Đang nạp... trong lúc chờ API phản hồi', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      delay: 600,
      statusCode: 201,
      body: { code: 201, message: 'OK', data: transactions[0] },
    }).as('depositSlow');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.get('.modal-actions button.primary-btn').should('be.disabled').and('contain.text', 'Đang nạp...');
    cy.wait('@depositSlow');
  });

  it('TC_DP_18: Hiển thị thông báo lỗi 400 từ Backend khi số tiền không hợp lệ', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 400,
      body: { code: 400, message: 'Số tiền nạp phải lớn hơn 0', data: null },
    }).as('depositInvalidAmount');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('50000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositInvalidAmount');
    cy.get('.feedback-banner.feedback-error').should('exist').and('contain.text', 'Số tiền nạp phải lớn hơn 0');
  });

  it('TC_DP_19: Hiển thị thông báo lỗi 400 khi Backend báo ví đã ngừng hoạt động', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 400,
      body: { code: 400, message: 'Ví đã ngừng hoạt động, không thể nạp tiền', data: null },
    }).as('depositInactiveWallet');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositInactiveWallet');
    cy.get('.feedback-banner.feedback-error').should('exist').and('contain.text', 'Ví đã ngừng hoạt động');
  });

  it('TC_DP_20: Hiển thị thông báo lỗi 400 khi Backend báo danh mục không phải loại INCOME', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 400,
      body: { code: 400, message: 'Danh mục nạp tiền phải là danh mục thu nhập (INCOME)', data: null },
    }).as('depositWrongCategoryType');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositWrongCategoryType');
    cy.get('.feedback-banner.feedback-error')
      .should('exist')
      .and('contain.text', 'Danh mục nạp tiền phải là danh mục thu nhập (INCOME)');
  });

  it('TC_DP_21: Hiển thị thông báo lỗi 404 khi ví hoặc danh mục không tồn tại', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 404,
      body: { code: 404, message: 'Không tìm thấy ví nhận tiền', data: null },
    }).as('depositNotFound');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositNotFound');
    cy.get('.feedback-banner.feedback-error').should('exist').and('contain.text', 'Không tìm thấy ví nhận tiền');
  });

  it('TC_DP_22: Hiển thị thông báo lỗi 403 khi nạp vào ví không thuộc quyền sở hữu', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 403,
      body: { code: 403, message: 'Bạn không có quyền nạp tiền vào ví này', data: null },
    }).as('depositForbidden');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositForbidden');
    cy.get('.feedback-banner.feedback-error')
      .should('exist')
      .and('contain.text', 'Bạn không có quyền nạp tiền vào ví này');
  });

  it('TC_DP_23: Chuyển hướng về /login khi API nạp tiền trả 401 Unauthorized', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 401,
      body: { code: 401, message: 'Unauthorized', data: null },
    }).as('depositUnauthorized');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositUnauthorized');
    cy.url().should('include', '/login');
  });

  it('TC_DP_24: Hiển thị thông báo fallback khi API trả 500 không kèm message', () => {
    cy.intercept('POST', '**/api/v1/transactions/deposit', {
      statusCode: 500,
      body: {},
    }).as('depositServerError');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('100000');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositServerError');
    cy.get('.feedback-banner.feedback-error')
      .should('exist')
      .and('contain.text', 'Nạp tiền vào ví thất bại. Vui lòng thử lại.');
  });

  it('TC_DP_25: Giữ modal và giá trị đã nhập khi lỗi API để người dùng có thể sửa và gửi lại', () => {
    let callCount = 0;
    cy.intercept('POST', '**/api/v1/transactions/deposit', (req) => {
      callCount += 1;
      if (callCount === 1) {
        req.reply({
          statusCode: 500,
          body: { code: 500, message: 'Lỗi máy chủ', data: null },
        });
        return;
      }
      req.reply({
        statusCode: 201,
        body: { code: 201, message: 'OK', data: transactions[0] },
      });
    }).as('depositRetry');

    openDepositModal();

    cy.get(DP_AMOUNT).clear().type('450000');
    cy.get(DP_NOTE).type('Tiền freelance');
    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();

    cy.wait('@depositRetry');
    cy.get('#deposit-modal-title').should('be.visible');
    cy.get(DP_AMOUNT).should('have.value', '450000');
    cy.get(DP_NOTE).should('have.value', 'Tiền freelance');

    cy.contains('.modal-actions button.primary-btn', 'Xác nhận nạp tiền').click();
    cy.wait('@depositRetry');
    cy.get('#deposit-modal-title').should('not.exist');
    cy.get('.feedback-banner.feedback-success').should('be.visible');
  });
});

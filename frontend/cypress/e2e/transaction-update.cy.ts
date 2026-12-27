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
  { walletId: 1, walletName: 'Tiền mặt', balance: 1500000, walletType: 'CASH', isActive: true },
  { walletId: 2, walletName: 'Vietcombank', balance: 5000000, walletType: 'BANK_ACCOUNT', isActive: true },
];

const createCategories = (): MockCategory[] => [
  { categoryId: 10, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
  { categoryId: 11, userId: 1, categoryName: 'Thưởng', categoryType: 'INCOME', isActive: true },
  { categoryId: 12, userId: 1, categoryName: 'Thu nhập ẩn', categoryType: 'INCOME', isActive: false },
  { categoryId: 20, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 21, userId: 1, categoryName: 'Di chuyển', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 22, userId: 1, categoryName: 'Chi tiêu ẩn', categoryType: 'EXPENSE', isActive: false },
];

const createTransactions = (): MockTransaction[] => [
  {
    transactionId: 101,
    walletId: 1,
    walletName: 'Tiền mặt',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 20,
    categoryName: 'Ăn uống',
    transactionType: 'EXPENSE',
    amount: 75000,
    transactionDate: '2026-12-09T12:30:00',
    note: 'Cơm trưa văn phòng',
  },
  {
    transactionId: 102,
    walletId: 2,
    walletName: 'Vietcombank',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 10,
    categoryName: 'Lương',
    transactionType: 'INCOME',
    amount: 10000000,
    transactionDate: '2026-12-05T09:00:00',
    note: 'Lương tháng 11',
  },
  {
    transactionId: 103,
    walletId: 2,
    walletName: 'Vietcombank',
    destinationWalletId: 1,
    destinationWalletName: 'Tiền mặt',
    categoryId: null,
    categoryName: null,
    transactionType: 'TRANSFER',
    amount: 500000,
    transactionDate: '2026-12-06T16:45:00',
    note: 'Rút tiền mặt',
  },
];

const ED_AMOUNT = '.modal-card input[formControlName="amount"]';
const ED_CATEGORY = '.modal-card select[formControlName="categoryId"]';
const ED_DATE = '.modal-card input[formControlName="transactionDate"]';
const ED_NOTE = '.modal-card input[formControlName="note"]';

describe('CNTT46-65 - Chỉnh sửa giao dịch (/transactions)', () => {
  let wallets: MockWallet[];
  let categories: MockCategory[];
  let transactions: MockTransaction[];
  let totalElements: number;
  let totalPages: number;

  beforeEach(() => {
    wallets = createWallets();
    categories = createCategories();
    transactions = createTransactions();
    totalElements = transactions.length;
    totalPages = 1;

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
      const page = Number(req.query['page'] ?? 0);
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: transactions,
            page,
            size: 10,
            totalElements,
            totalPages,
          },
        },
      });
    }).as('getTransactions');
  });

  const visitTransactions = () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getCategories', '@getTransactions']);
  };

  it('TC_UP_01: Bấm nút Sửa trên dòng giao dịch mở modal Chỉnh sửa giao dịch', () => {
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get('#edit-tx-modal-title').should('be.visible').and('contain.text', 'Chỉnh sửa giao dịch');
    cy.get(ED_AMOUNT).should('be.visible');
    cy.get(ED_CATEGORY).should('be.visible');
    cy.get(ED_DATE).should('be.visible');
    cy.get(ED_NOTE).should('be.visible');
  });

  it('TC_UP_02: Modal sửa giao dịch EXPENSE nạp sẵn đúng số tiền, danh mục, ngày và ghi chú hiện tại', () => {
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();

    cy.get(ED_AMOUNT).should('have.value', '75000');
    cy.get(`${ED_CATEGORY} option:selected`).should('contain.text', 'Ăn uống');
    cy.get(ED_DATE).should('have.value', '2026-12-09T12:30');
    cy.get(ED_NOTE).should('have.value', 'Cơm trưa văn phòng');
  });

  it('TC_UP_03: Khi sửa giao dịch INCOME, dropdown danh mục chỉ liệt kê danh mục INCOME', () => {
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 102"]').click();

    cy.get(ED_CATEGORY).should('contain.text', 'Lương');
    cy.get(ED_CATEGORY).should('contain.text', 'Thưởng');
    cy.get(ED_CATEGORY).should('not.contain.text', 'Ăn uống');
    cy.get(ED_CATEGORY).should('not.contain.text', 'Di chuyển');
  });

  it('TC_UP_04: Khi sửa giao dịch EXPENSE, dropdown danh mục chỉ liệt kê danh mục EXPENSE', () => {
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();

    cy.get(ED_CATEGORY).should('contain.text', 'Ăn uống');
    cy.get(ED_CATEGORY).should('contain.text', 'Di chuyển');
    cy.get(ED_CATEGORY).should('not.contain.text', 'Lương');
    cy.get(ED_CATEGORY).should('not.contain.text', 'Thưởng');
  });

  it('TC_UP_05: Danh mục đã ngừng hoạt động không xuất hiện trong dropdown chỉnh sửa', () => {
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_CATEGORY).should('not.contain.text', 'Chi tiêu ẩn');
  });

  it('TC_UP_06: Khi sửa giao dịch TRANSFER, tự động ẩn dropdown danh mục', () => {
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 103"]').click();

    cy.get('#edit-tx-modal-title').should('be.visible');
    cy.get(ED_CATEGORY).should('not.exist');
    cy.get(ED_AMOUNT).should('have.value', '500000');
  });

  it('TC_UP_07: Hiển thị lỗi validation và không gọi API khi số tiền <= 0 hoặc bị xóa trắng', () => {
    cy.intercept('PUT', '**/api/v1/transactions/*').as('updateInvalidAmount');
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_AMOUNT).clear().type('0');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.get('.modal-card small.error-text').should('contain.text', 'Số tiền phải lớn hơn 0.');
    cy.get('@updateInvalidAmount.all').should('have.length', 0);
  });

  it('TC_UP_08: Bỏ trống ngày giao dịch thì payload lược bỏ transactionDate (giữ nguyên ngày cũ)', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', (req) => {
      expect(req.body.transactionDate).to.be.undefined;
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: transactions[0] },
      });
    }).as('updateNoDate');
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_DATE).clear();
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateNoDate');
    cy.get('#edit-tx-modal-title').should('not.exist');
  });

  it('TC_UP_09: Không cho gửi API khi ghi chú chỉnh sửa vượt quá 500 ký tự', () => {
    cy.intercept('PUT', '**/api/v1/transactions/*').as('updateLongNote');
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_NOTE).invoke('val', 'U'.repeat(501)).trigger('input');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.get('#edit-tx-modal-title').should('be.visible');
    cy.get('@updateLongNote.all').should('have.length', 0);
  });

  it('TC_UP_10: Bấm Hủy trên modal chỉnh sửa đóng modal và không gửi PUT request', () => {
    cy.intercept('PUT', '**/api/v1/transactions/*').as('updateCancel');
    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_AMOUNT).clear().type('99000');
    cy.contains('.modal-actions button.secondary-btn', 'Hủy').click();

    cy.get('#edit-tx-modal-title').should('not.exist');
    cy.get('@updateCancel.all').should('have.length', 0);
  });

  it('TC_UP_11: Chỉnh sửa giao dịch EXPENSE thành công, đồng bộ số dư ví và hiển thị thông báo', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', (req) => {
      expect(req.body).to.deep.equal({
        amount: 120000,
        categoryId: 21,
        transactionDate: '2026-12-10T08:15:00',
        note: 'Đi taxi đi làm',
      });
      transactions[0] = {
        ...transactions[0],
        amount: 120000,
        categoryId: 21,
        categoryName: 'Di chuyển',
        transactionDate: '2026-12-10T08:15:00',
        note: 'Đi taxi đi làm',
      };
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'Cập nhật thành công', data: transactions[0] },
      });
    }).as('updateExpense');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_AMOUNT).clear().type('120000');
    cy.get(ED_CATEGORY).select(2);
    cy.get(ED_DATE).clear().type('2026-12-10T08:15');
    cy.get(ED_NOTE).clear().type('Đi taxi đi làm');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateExpense');
    cy.wait('@getWallets');
    cy.wait('@getTransactions');

    cy.get('#edit-tx-modal-title').should('not.exist');
    cy.get('.feedback-banner.feedback-success').should(
      'contain.text',
      'Đã cập nhật thông tin giao dịch và đồng bộ số dư ví.',
    );
    cy.get('.tx-item').first().should('contain.text', 'Di chuyển').and('contain.text', '120.000');
  });

  it('TC_UP_12: Chỉnh sửa giao dịch INCOME thành công với danh mục thu nhập khác', () => {
    cy.intercept('PUT', '**/api/v1/transactions/102', (req) => {
      expect(req.body.amount).to.equal(12500000);
      expect(req.body.categoryId).to.equal(11);
      transactions[1] = {
        ...transactions[1],
        amount: 12500000,
        categoryId: 11,
        categoryName: 'Thưởng',
      };
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: transactions[1] },
      });
    }).as('updateIncome');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 102"]').click();
    cy.get(ED_AMOUNT).clear().type('12500000');
    cy.get(ED_CATEGORY).select(2);
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateIncome');
    cy.wait('@getTransactions');
    cy.get('.tx-item').eq(1).should('contain.text', 'Thưởng').and('contain.text', '12.500.000');
  });

  it('TC_UP_13: Chỉnh sửa giao dịch TRANSFER thành công và lược bỏ categoryId khỏi payload', () => {
    cy.intercept('PUT', '**/api/v1/transactions/103', (req) => {
      expect(req.body.categoryId).to.be.undefined;
      expect(req.body.amount).to.equal(600000);
      expect(req.body.note).to.equal('Điều chỉnh tiền rút');
      transactions[2] = { ...transactions[2], amount: 600000, note: 'Điều chỉnh tiền rút' };
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: transactions[2] },
      });
    }).as('updateTransfer');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 103"]').click();
    cy.get(ED_AMOUNT).clear().type('600000');
    cy.get(ED_NOTE).clear().type('Điều chỉnh tiền rút');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateTransfer');
    cy.wait('@getTransactions');
    cy.get('.tx-item').eq(2).should('contain.text', '600.000');
  });

  it('TC_UP_14: Tự động trim ghi chú và gửi chuỗi rỗng khi xóa sạch ghi chú', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', (req) => {
      expect(req.body.note).to.equal('');
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: transactions[0] },
      });
    }).as('updateEmptyNote');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_NOTE).clear().type('   ');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateEmptyNote');
  });

  it('TC_UP_15: Tải lại đúng trang phân trang hiện tại sau khi lưu chỉnh sửa giao dịch', () => {
    totalElements = 15;
    totalPages = 2;

    cy.intercept('PUT', '**/api/v1/transactions/101', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: transactions[0] },
    }).as('updateOnPage2');

    visitTransactions();
    cy.contains('.pagination-bar button', 'Trang sau').click();
    cy.wait('@getTransactions').its('request.url').should('include', 'page=1');

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_AMOUNT).clear().type('80000');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateOnPage2');
    cy.wait('@getTransactions').its('request.url').should('include', 'page=1');
  });

  it('TC_UP_16: Chuẩn hóa chuỗi transactionDate có :00 ở cuối khi gửi lên Backend', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', (req) => {
      expect(req.body.transactionDate).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00$/);
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: transactions[0] },
      });
    }).as('updateDateFormat');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_DATE).clear().type('2026-12-01T19:45');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateDateFormat');
  });

  it('TC_UP_17: Đính kèm header Authorization Bearer token khi gọi PUT /api/v1/transactions/{id}', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', (req) => {
      expect(req.headers.authorization).to.equal('Bearer mock-jwt-token-12345');
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: transactions[0] },
      });
    }).as('updateAuthHeader');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateAuthHeader');
  });

  it('TC_UP_18: Nút Lưu thay đổi chuyển sang Đang lưu... và disabled trong khi chờ phản hồi API', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', {
      delay: 600,
      statusCode: 200,
      body: { code: 200, message: 'OK', data: transactions[0] },
    }).as('updateSlow');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.get('.modal-actions button.primary-btn').should('be.disabled').and('contain.text', 'Đang lưu...');
    cy.wait('@updateSlow');
  });

  it('TC_UP_19: Hiển thị thông báo lỗi 400 khi sửa tăng số tiền làm số dư ví bị âm', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', {
      statusCode: 400,
      body: { code: 400, message: 'Số dư ví không đủ sau khi điều chỉnh giao dịch', data: null },
    }).as('updateInsufficient');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_AMOUNT).clear().type('99999999');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateInsufficient');
    cy.get('.feedback-banner.feedback-error')
      .should('exist')
      .and('contain.text', 'Số dư ví không đủ sau khi điều chỉnh giao dịch');
  });

  it('TC_UP_20: Hiển thị thông báo lỗi 400 khi Backend báo ví đã ngừng hoạt động hoặc sai danh mục', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', {
      statusCode: 400,
      body: { code: 400, message: 'Không thể chỉnh sửa giao dịch của ví đã ngừng hoạt động', data: null },
    }).as('updateInactiveWallet');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateInactiveWallet');
    cy.get('.feedback-banner.feedback-error')
      .should('exist')
      .and('contain.text', 'Không thể chỉnh sửa giao dịch của ví đã ngừng hoạt động');
  });

  it('TC_UP_21: Hiển thị thông báo lỗi 404 khi giao dịch không tồn tại trên hệ thống', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', {
      statusCode: 404,
      body: { code: 404, message: 'Không tìm thấy giao dịch #101', data: null },
    }).as('updateNotFound');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateNotFound');
    cy.get('.feedback-banner.feedback-error').should('exist').and('contain.text', 'Không tìm thấy giao dịch #101');
  });

  it('TC_UP_22: Hiển thị thông báo lỗi 403 khi chỉnh sửa giao dịch không thuộc sở hữu', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', {
      statusCode: 403,
      body: { code: 403, message: 'Bạn không có quyền chỉnh sửa giao dịch này', data: null },
    }).as('updateForbidden');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateForbidden');
    cy.get('.feedback-banner.feedback-error')
      .should('exist')
      .and('contain.text', 'Bạn không có quyền chỉnh sửa giao dịch này');
  });

  it('TC_UP_23: Chuyển hướng về /login khi API cập nhật trả 401 Unauthorized', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', {
      statusCode: 401,
      body: { code: 401, message: 'Unauthorized', data: null },
    }).as('updateUnauthorized');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateUnauthorized');
    cy.url().should('include', '/login');
  });

  it('TC_UP_24: Hiển thị thông báo fallback khi API chỉnh sửa trả 500 không có message', () => {
    cy.intercept('PUT', '**/api/v1/transactions/101', {
      statusCode: 500,
      body: {},
    }).as('updateServerError');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateServerError');
    cy.get('.feedback-banner.feedback-error')
      .should('exist')
      .and('contain.text', 'Không thể chỉnh sửa giao dịch. Vui lòng thử lại.');
  });

  it('TC_UP_25: Giữ modal và giá trị đã sửa khi gặp lỗi API để người dùng thử lưu lại thành công', () => {
    let attempt = 0;
    cy.intercept('PUT', '**/api/v1/transactions/101', (req) => {
      attempt += 1;
      if (attempt === 1) {
        req.reply({
          statusCode: 400,
          body: { code: 400, message: 'Tạm thời không lưu được', data: null },
        });
        return;
      }
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'OK', data: transactions[0] },
      });
    }).as('updateRetry');

    visitTransactions();

    cy.get('button[aria-label="Sửa giao dịch 101"]').click();
    cy.get(ED_AMOUNT).clear().type('90000');
    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();

    cy.wait('@updateRetry');
    cy.get('#edit-tx-modal-title').should('be.visible');
    cy.get(ED_AMOUNT).should('have.value', '90000');

    cy.contains('.modal-actions button.primary-btn', 'Lưu thay đổi').click();
    cy.wait('@updateRetry');
    cy.get('#edit-tx-modal-title').should('not.exist');
    cy.get('.feedback-banner.feedback-success').should('be.visible');
  });
});

export {};

const setupAuth = (win: Window) => {
  win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
  win.sessionStorage.setItem('expense-management-user-full-name', 'Trần Minh Vương');
  win.sessionStorage.setItem('expense-management-username', 'tranminhvuong');
  win.sessionStorage.setItem('expense-management-user-email', 'vuong@gmail.com');
  win.sessionStorage.setItem('expense-management-user-role', 'USER');
};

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

const mockWallets = [
  { walletId: 1, walletName: 'Tiền mặt', balance: 1500000, walletType: 'CASH', isActive: true },
  { walletId: 2, walletName: 'Vietcombank', balance: 5000000, walletType: 'BANK_ACCOUNT', isActive: true },
];

const mockCategories = [
  { categoryId: 10, userId: null, categoryName: 'Lương', categoryType: 'INCOME', isActive: true },
  { categoryId: 20, userId: null, categoryName: 'Ăn uống', categoryType: 'EXPENSE', isActive: true },
  { categoryId: 21, userId: 1, categoryName: 'Mua sắm', categoryType: 'EXPENSE', isActive: true },
];

const sampleTransactions: MockTransaction[] = [
  {
    transactionId: 1,
    walletId: 2,
    walletName: 'Vietcombank',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 10,
    categoryName: 'Lương',
    transactionType: 'INCOME',
    amount: 15000000,
    transactionDate: '2026-12-01T09:00:00',
    note: 'Nhận lương tháng 12',
  },
  {
    transactionId: 2,
    walletId: 1,
    walletName: 'Tiền mặt',
    destinationWalletId: null,
    destinationWalletName: null,
    categoryId: 20,
    categoryName: 'Ăn uống',
    transactionType: 'EXPENSE',
    amount: 65000,
    transactionDate: '2026-12-02T12:15:00',
    note: 'Phở bò',
  },
  {
    transactionId: 3,
    walletId: 2,
    walletName: 'Vietcombank',
    destinationWalletId: 1,
    destinationWalletName: 'Tiền mặt',
    categoryId: null,
    categoryName: null,
    transactionType: 'TRANSFER',
    amount: 1000000,
    transactionDate: '2026-12-03T15:30:00',
    note: 'Chuyển sang tiền mặt',
  },
];

const FL_WALLET = '.filter-grid select[formControlName="walletId"]';
const FL_CATEGORY = '.filter-grid select[formControlName="categoryId"]';
const FL_TYPE = '.filter-grid select[formControlName="transactionType"]';
const FL_FROM = '.filter-grid input[formControlName="fromDate"]';
const FL_TO = '.filter-grid input[formControlName="toDate"]';
const FL_KEYWORD = '.filter-grid input[formControlName="keyword"]';

describe('CNTT46-65 - Xem lịch sử & lọc giao dịch (/transactions)', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: mockWallets },
    }).as('getWallets');

    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: mockCategories },
    }).as('getCategories');

    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'OK',
        data: {
          items: sampleTransactions,
          page: 0,
          size: 10,
          totalElements: sampleTransactions.length,
          totalPages: 1,
        },
      },
    }).as('getTransactions');
  });

  const visitHistory = () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait(['@getWallets', '@getCategories', '@getTransactions']);
  };

  it('TC_HS_01: Tải trang Sổ giao dịch tự động gọi API mặc định page=0&size=10 và hiển thị tiêu đề', () => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.page).to.equal('0');
      expect(interception.request.query.size).to.equal('10');
    });

    cy.get('h1').should('contain.text', 'Sổ giao dịch & Nạp tiền');
    cy.get('#history-list-title').should('contain.text', 'Lịch sử giao dịch');
  });

  it('TC_HS_02: Hiển thị chính xác tổng số giao dịch trong mô tả danh sách', () => {
    visitHistory();

    cy.get('.history-card .panel-heading p').should('contain.text', 'Tổng cộng 3 giao dịch');
    cy.get('.tx-item').should('have.length', 3);
  });

  it('TC_HS_03: Hiển thị đúng nhãn loại và định dạng số tiền của INCOME, EXPENSE và TRANSFER', () => {
    visitHistory();

    cy.get('.tx-item').eq(0).within(() => {
      cy.get('strong').should('contain.text', 'Lương');
      cy.get('.type-pill').should('contain.text', 'Thu nhập');
      cy.get('.tx-amount.amount-income').should('contain.text', '+').and('contain.text', '15.000.000');
    });

    cy.get('.tx-item').eq(1).within(() => {
      cy.get('strong').should('contain.text', 'Ăn uống');
      cy.get('.type-pill').should('contain.text', 'Chi tiêu');
      cy.get('.tx-amount.amount-expense').should('contain.text', '-').and('contain.text', '65.000');
    });

    cy.get('.tx-item').eq(2).within(() => {
      cy.get('strong').should('contain.text', 'Vietcombank → Tiền mặt');
      cy.get('.type-pill').should('contain.text', 'Chuyển tiền');
      cy.get('.tx-amount.amount-transfer')
        .should('contain.text', '1.000.000')
        .and('not.contain.text', '+')
        .and('not.contain.text', '-');
    });
  });

  it('TC_HS_04: Hiển thị metadata gồm tên ví, ngày giờ dd/MM/yyyy HH:mm và ghi chú', () => {
    visitHistory();

    cy.get('.tx-item').eq(0).find('.tx-meta')
      .should('contain.text', 'Vietcombank')
      .and('contain.text', '01/12/2026 09:00')
      .and('contain.text', 'Nhận lương tháng 12');
  });

  it('TC_HS_05: Hiển thị nhãn loại dự phòng khi giao dịch INCOME/EXPENSE không có categoryName', () => {
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'OK',
        data: {
          items: [
            {
              transactionId: 10,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: null,
              destinationWalletName: null,
              categoryId: null,
              categoryName: null,
              transactionType: 'INCOME',
              amount: 200000,
              transactionDate: '2026-12-04T10:00:00',
              note: null,
            },
          ],
          page: 0,
          size: 10,
          totalElements: 1,
          totalPages: 1,
        },
      },
    }).as('getNoCategoryTx');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getNoCategoryTx');

    cy.get('.tx-item').first().find('strong').should('contain.text', 'Thu nhập');
  });

  it('TC_HS_06: Hiển thị thông báo đang tải trong lúc chờ API lịch sử giao dịch', () => {
    cy.intercept('GET', '**/api/v1/transactions*', {
      delay: 600,
      statusCode: 200,
      body: {
        code: 200,
        message: 'OK',
        data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 },
      },
    }).as('getSlowHistory');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.get('.state-box').should('contain.text', 'Đang tải lịch sử giao dịch...');
    cy.wait('@getSlowHistory');
  });

  it('TC_HS_07: Hiển thị trạng thái rỗng Chưa có giao dịch phù hợp khi không có dữ liệu', () => {
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'OK',
        data: { items: [], page: 0, size: 10, totalElements: 0, totalPages: 0 },
      },
    }).as('getEmptyHistory');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getEmptyHistory');

    cy.get('.history-card .panel-heading p').should('contain.text', 'Tổng cộng 0 giao dịch');
    cy.get('.state-box').should('contain.text', 'Chưa có giao dịch phù hợp');
  });

  it('TC_HS_08: Hiển thị thông báo lỗi và nút Thử lại khi API lịch sử trả 500, bấm Thử lại tải lại thành công', () => {
    let attempt = 0;
    cy.intercept('GET', '**/api/v1/transactions*', (req) => {
      attempt += 1;
      if (attempt === 1) {
        req.reply({
          statusCode: 500,
          body: { code: 500, message: 'Không thể kết nối CSDL', data: null },
        });
        return;
      }
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: sampleTransactions,
            page: 0,
            size: 10,
            totalElements: 3,
            totalPages: 1,
          },
        },
      });
    }).as('getHistoryRetry');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getHistoryRetry');

    cy.get('.state-box.error-text').should('contain.text', 'Không thể kết nối CSDL');
    cy.contains('.state-box button.secondary-btn', 'Thử lại').click();

    cy.wait('@getHistoryRetry');
    cy.get('.tx-item').should('have.length', 3);
  });

  it('TC_HS_09: Bấm liên kết Chuyển tiền ví chuyển hướng đúng sang /wallets', () => {
    visitHistory();

    cy.contains('a.secondary-link', 'Chuyển tiền ví').click();
    cy.url().should('include', '/wallets');
  });

  it('TC_HS_10: Lọc giao dịch theo Ví gửi đúng tham số walletId', () => {
    visitHistory();

    cy.get(FL_WALLET).select(1);
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.walletId).to.equal('1');
      expect(interception.request.query.page).to.equal('0');
    });
  });

  it('TC_HS_11: Lọc giao dịch theo Danh mục gửi đúng tham số categoryId', () => {
    visitHistory();

    cy.get(FL_CATEGORY).select(2);
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.categoryId).to.equal('20');
    });
  });

  it('TC_HS_12: Lọc theo Loại giao dịch INCOME gửi transactionType=INCOME', () => {
    visitHistory();

    cy.get(FL_TYPE).select('INCOME');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.transactionType).to.equal('INCOME');
    });
  });

  it('TC_HS_13: Lọc theo Loại giao dịch EXPENSE gửi transactionType=EXPENSE', () => {
    visitHistory();

    cy.get(FL_TYPE).select('EXPENSE');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.transactionType).to.equal('EXPENSE');
    });
  });

  it('TC_HS_14: Lọc theo Loại giao dịch TRANSFER gửi transactionType=TRANSFER', () => {
    visitHistory();

    cy.get(FL_TYPE).select('TRANSFER');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.transactionType).to.equal('TRANSFER');
    });
  });

  it('TC_HS_15: Lọc theo Từ ngày gửi query fromDate với hậu tố T00:00:00', () => {
    visitHistory();

    cy.get(FL_FROM).type('2026-12-01');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.fromDate).to.equal('2026-12-01T00:00:00');
    });
  });

  it('TC_HS_16: Lọc theo Đến ngày gửi query toDate với hậu tố T23:59:59', () => {
    visitHistory();

    cy.get(FL_TO).type('2026-12-10');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.toDate).to.equal('2026-12-10T23:59:59');
    });
  });

  it('TC_HS_17: Lọc theo khoảng ngày Từ ngày - Đến ngày hợp lệ cùng lúc', () => {
    visitHistory();

    cy.get(FL_FROM).type('2026-12-01');
    cy.get(FL_TO).type('2026-12-15');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.fromDate).to.equal('2026-12-01T00:00:00');
      expect(interception.request.query.toDate).to.equal('2026-12-15T23:59:59');
    });
  });

  it('TC_HS_18: Lọc khi Từ ngày bằng Đến ngày vẫn hợp lệ và truy vấn cả ngày đó', () => {
    visitHistory();

    cy.get(FL_FROM).type('2026-12-05');
    cy.get(FL_TO).type('2026-12-05');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.fromDate).to.equal('2026-12-05T00:00:00');
      expect(interception.request.query.toDate).to.equal('2026-12-05T23:59:59');
    });
  });

  it('TC_HS_19: Hiển thị lỗi và không gọi API lọc khi Từ ngày lớn hơn Đến ngày', () => {
    visitHistory();

    cy.get(FL_FROM).type('2026-12-20');
    cy.get(FL_TO).type('2026-12-10');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.get('.feedback-banner.feedback-error')
      .should('be.visible')
      .and('contain.text', 'Ngày bắt đầu không được sau ngày kết thúc.');
    cy.get('@getTransactions.all').should('have.length', 1);
  });

  it('TC_HS_20: Lọc theo từ khóa ghi chú tự động trim khoảng trắng đầu cuối', () => {
    visitHistory();

    cy.get(FL_KEYWORD).type('   Phở bò   ');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.keyword).to.equal('Phở bò');
    });
  });

  it('TC_HS_21: Nhập từ khóa chỉ toàn khoảng trắng thì không đính kèm query keyword', () => {
    visitHistory();

    cy.get(FL_KEYWORD).type('     ');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.keyword).to.be.undefined;
    });
  });

  it('TC_HS_22: Kết hợp nhiều điều kiện lọc cùng lúc trên một request', () => {
    visitHistory();

    cy.get(FL_WALLET).select(2);
    cy.get(FL_CATEGORY).select(1);
    cy.get(FL_TYPE).select('INCOME');
    cy.get(FL_FROM).type('2026-12-01');
    cy.get(FL_TO).type('2026-12-31');
    cy.get(FL_KEYWORD).type('lương');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query).to.include({
        walletId: '2',
        categoryId: '10',
        transactionType: 'INCOME',
        fromDate: '2026-12-01T00:00:00',
        toDate: '2026-12-31T23:59:59',
        keyword: 'lương',
        page: '0',
      });
    });
  });

  it('TC_HS_23: Bấm Lọc giao dịch khi đang ở trang 2 sẽ tự động reset về page=0', () => {
    cy.intercept('GET', '**/api/v1/transactions*', (req) => {
      const page = Number(req.query['page'] ?? 0);
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: sampleTransactions,
            page,
            size: 10,
            totalElements: 20,
            totalPages: 2,
          },
        },
      });
    }).as('getPaged');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getPaged');

    cy.contains('.pagination-bar button', 'Trang sau').click();
    cy.wait('@getPaged').its('request.query.page').should('equal', '1');

    cy.get(FL_TYPE).select('EXPENSE');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();
    cy.wait('@getPaged').its('request.query.page').should('equal', '0');
  });

  it('TC_HS_24: Bấm Đặt lại xóa toàn bộ bộ lọc, ẩn lỗi ngày và tải lại danh sách mặc định', () => {
    visitHistory();

    cy.get(FL_TYPE).select('EXPENSE');
    cy.get(FL_FROM).type('2026-12-20');
    cy.get(FL_TO).type('2026-12-10');
    cy.get(FL_KEYWORD).type('Ăn trưa');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();
    cy.get('.feedback-banner.feedback-error').should('be.visible');

    cy.contains('.filter-actions button.secondary-btn', 'Đặt lại').click();

    cy.wait('@getTransactions').then((interception) => {
      expect(interception.request.query.walletId).to.be.undefined;
      expect(interception.request.query.categoryId).to.be.undefined;
      expect(interception.request.query.transactionType).to.be.undefined;
      expect(interception.request.query.fromDate).to.be.undefined;
      expect(interception.request.query.toDate).to.be.undefined;
      expect(interception.request.query.keyword).to.be.undefined;
      expect(interception.request.query.page).to.equal('0');
    });

    cy.get(FL_KEYWORD).should('have.value', '');
    cy.get('.feedback-banner.feedback-error').should('not.exist');
  });

  it('TC_HS_25: Ẩn thanh phân trang khi totalPages <= 1', () => {
    visitHistory();

    cy.get('.pagination-bar').should('not.exist');
  });

  it('TC_HS_26: Hiển thị thanh phân trang khi totalPages > 1 và disable Trang trước ở trang 1', () => {
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 200,
      body: {
        code: 200,
        message: 'OK',
        data: {
          items: sampleTransactions,
          page: 0,
          size: 10,
          totalElements: 25,
          totalPages: 3,
        },
      },
    }).as('getPage0');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getPage0');

    cy.get('.pagination-bar').should('be.visible').and('contain.text', 'Trang 1 / 3');
    cy.contains('.pagination-bar button', 'Trang trước').should('be.disabled');
    cy.contains('.pagination-bar button', 'Trang sau').should('not.be.disabled');
  });

  it('TC_HS_27: Bấm Trang sau chuyển sang page=1 và vẫn giữ nguyên bộ lọc đang áp dụng', () => {
    cy.intercept('GET', '**/api/v1/transactions*', (req) => {
      const page = Number(req.query['page'] ?? 0);
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: sampleTransactions,
            page,
            size: 10,
            totalElements: 25,
            totalPages: 3,
          },
        },
      });
    }).as('getPagedFilter');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getPagedFilter');

    cy.get(FL_TYPE).select('EXPENSE');
    cy.contains('.filter-actions button.primary-btn', 'Lọc giao dịch').click();
    cy.wait('@getPagedFilter');

    cy.contains('.pagination-bar button', 'Trang sau').click();
    cy.wait('@getPagedFilter').then((interception) => {
      expect(interception.request.query.page).to.equal('1');
      expect(interception.request.query.transactionType).to.equal('EXPENSE');
    });
    cy.get('.pagination-bar').should('contain.text', 'Trang 2 / 3');
  });

  it('TC_HS_28: Vô hiệu hóa nút Trang sau khi đang ở trang cuối cùng', () => {
    cy.intercept('GET', '**/api/v1/transactions*', (req) => {
      const page = Number(req.query['page'] ?? 0);
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: sampleTransactions,
            page,
            size: 10,
            totalElements: 15,
            totalPages: 2,
          },
        },
      });
    }).as('getLastPage');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getLastPage');

    cy.contains('.pagination-bar button', 'Trang sau').click();
    cy.wait('@getLastPage');

    cy.get('.pagination-bar').should('contain.text', 'Trang 2 / 2');
    cy.contains('.pagination-bar button', 'Trang sau').should('be.disabled');
    cy.contains('.pagination-bar button', 'Trang trước').should('not.be.disabled');
  });

  it('TC_HS_29: Bấm Trang trước từ trang 2 quay về trang 1 (page=0)', () => {
    cy.intercept('GET', '**/api/v1/transactions*', (req) => {
      const page = Number(req.query['page'] ?? 0);
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: sampleTransactions,
            page,
            size: 10,
            totalElements: 15,
            totalPages: 2,
          },
        },
      });
    }).as('getPrevPage');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getPrevPage');

    cy.contains('.pagination-bar button', 'Trang sau').click();
    cy.wait('@getPrevPage').its('request.query.page').should('equal', '1');

    cy.contains('.pagination-bar button', 'Trang trước').click();
    cy.wait('@getPrevPage').its('request.query.page').should('equal', '0');
    cy.get('.pagination-bar').should('contain.text', 'Trang 1 / 2');
  });

  it('TC_HS_30: Chuyển hướng về /login khi API tải lịch sử trả 401 Unauthorized', () => {
    cy.intercept('GET', '**/api/v1/transactions*', {
      statusCode: 401,
      body: { code: 401, message: 'Unauthorized', data: null },
    }).as('getHistory401');

    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getHistory401');

    cy.url().should('include', '/login');
  });
});

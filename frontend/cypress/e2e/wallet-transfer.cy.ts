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

const createInitialWallets = (): MockWallet[] => [
  {
    walletId: 1,
    walletName: 'Tiền mặt',
    balance: 1500000,
    walletType: 'CASH',
    isActive: true,
  },
  {
    walletId: 2,
    walletName: 'Vietcombank',
    balance: 5000000,
    walletType: 'BANK_ACCOUNT',
    isActive: true,
  },
  {
    walletId: 3,
    walletName: 'Ví MoMo',
    balance: 800000,
    walletType: 'MOMO',
    isActive: true,
  },
  {
    walletId: 4,
    walletName: 'Ví cũ đã khóa',
    balance: 300000,
    walletType: 'CASH',
    isActive: false,
  },
];

const SRC_SELECT = '.transfer-card select[formControlName="sourceWalletId"]';
const DST_SELECT = '.transfer-card select[formControlName="destinationWalletId"]';
const AMOUNT_INPUT = '.transfer-card .amount-input input';
const NOTE_INPUT = '.transfer-card input[formControlName="note"]';

describe('CNTT46-65 - Chuyển tiền giữa các ví (/wallets)', () => {
  let wallets: MockWallet[];

  beforeEach(() => {
    wallets = createInitialWallets();

    cy.intercept('GET', '**/api/v1/wallets', (req) => {
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'Lấy danh sách ví thành công',
          data: wallets,
        },
      });
    }).as('getWallets');
  });

  const visitWallets = () => {
    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets');
  };

  it('TC_TF_01: Hiển thị đầy đủ khu vực và các trường chuyển tiền nội bộ trên trang Ví', () => {
    visitWallets();

    cy.get('#wallet-transfer-title').should('contain.text', 'Chuyển tiền giữa các ví');
    cy.get('.transfer-card form').should('be.visible');
    cy.get(SRC_SELECT).should('be.visible');
    cy.get(DST_SELECT).should('be.visible');
    cy.get(AMOUNT_INPUT).should('be.visible');
    cy.get(NOTE_INPUT).should('be.visible');
    cy.get('button.transfer-submit-btn').should('contain.text', 'Chuyển tiền');
  });

  it('TC_TF_02: Hiển thị gợi ý cần ít nhất 2 ví đang hoạt động khi chỉ có 1 ví active', () => {
    wallets = [
      {
        walletId: 1,
        walletName: 'Tiền mặt',
        balance: 1500000,
        walletType: 'CASH',
        isActive: true,
      },
      {
        walletId: 4,
        walletName: 'Ví cũ đã khóa',
        balance: 300000,
        walletType: 'CASH',
        isActive: false,
      },
    ];

    visitWallets();

    cy.get('.empty-transfer-hint').should(
      'contain.text',
      'Cần ít nhất 2 ví đang hoạt động để thực hiện chuyển tiền nội bộ.',
    );
    cy.get('.transfer-card form').should('not.exist');
  });

  it('TC_TF_03: Chỉ hiển thị ví đang hoạt động trong dropdown nguồn và đích, ẩn ví đã ngừng sử dụng', () => {
    visitWallets();

    cy.get(`${SRC_SELECT} option`).should('have.length', 4);
    cy.get(SRC_SELECT).should('not.contain.text', 'Ví cũ đã khóa');
    cy.get(`${DST_SELECT} option`).should('have.length', 4);
    cy.get(DST_SELECT).should('not.contain.text', 'Ví cũ đã khóa');
  });

  it('TC_TF_04: Không gửi API khi chưa chọn ví nguồn hoặc ví đích', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer').as('transferRequest');
    visitWallets();

    cy.get(AMOUNT_INPUT).type('200000');
    cy.get('button.transfer-submit-btn').click();

    cy.get('#transfer-confirm-title').should('not.exist');
    cy.get('@transferRequest.all').should('have.length', 0);
  });

  it('TC_TF_05: Hiển thị số dư khả dụng tương ứng ngay khi chọn ví nguồn', () => {
    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get('.balance-hint').should('be.visible').and('contain.text', 'Khả dụng:').and('contain.text', '1.500.000');
  });

  it('TC_TF_06: Dropdown ví đích tự động loại bỏ ví nguồn đã chọn', () => {
    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(`${DST_SELECT} option`).should('have.length', 3);
    cy.get(DST_SELECT).should('not.contain.text', 'Tiền mặt');
    cy.get(DST_SELECT).should('contain.text', 'Vietcombank');
  });

  it('TC_TF_07: Đổi ví nguồn sang ví đang làm ví đích thì tự reset ví đích về mặc định', () => {
    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(SRC_SELECT).select(2);

    cy.get(`${DST_SELECT} option:selected`).should('contain.text', 'Chọn ví đích');
  });

  it('TC_TF_08: Tự động loại bỏ chữ/ký tự đặc biệt và định dạng dấu phân cách nghìn khi nhập số tiền', () => {
    visitWallets();

    cy.get(AMOUNT_INPUT).type('1abc000!@#500');
    cy.get(AMOUNT_INPUT).should('have.value', '1.000.500');
  });

  it('TC_TF_09: Hiển thị lỗi validation khi số tiền bằng 0 hoặc để trống', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer').as('transferRequest');
    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('0');
    cy.get('button.transfer-submit-btn').click();

    cy.get('.transfer-card .field-error').should('contain.text', 'Vui lòng nhập số tiền hợp lệ lớn hơn 0.');
    cy.get('#transfer-confirm-title').should('not.exist');
    cy.get('@transferRequest.all').should('have.length', 0);
  });

  it('TC_TF_10: Báo lỗi ngay trên UI khi số tiền chuyển vượt quá số dư ví nguồn', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer').as('transferRequest');
    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('2000000');
    cy.get('button.transfer-submit-btn').click();

    cy.get('.transfer-feedback.feedback-error').should(
      'contain.text',
      'Số tiền chuyển không được vượt quá số dư ví nguồn.',
    );
    cy.get('#transfer-confirm-title').should('not.exist');
    cy.get('@transferRequest.all').should('have.length', 0);
  });

  it('TC_TF_11: Không cho mở modal xác nhận khi ghi chú vượt quá 500 ký tự', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer').as('transferRequest');
    visitWallets();

    const longNote = 'A'.repeat(501);
    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get(NOTE_INPUT).invoke('val', longNote).trigger('input');
    cy.get('button.transfer-submit-btn').click();

    cy.get('#transfer-confirm-title').should('not.exist');
    cy.get('@transferRequest.all').should('have.length', 0);
  });

  it('TC_TF_12: Mở modal xác nhận hiển thị đúng Từ ví, Đến ví, Số tiền và Ghi chú', () => {
    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('500000');
    cy.get(NOTE_INPUT).type('Chuyển tiền sinh hoạt');
    cy.get('button.transfer-submit-btn').click();

    cy.get('.transfer-confirm-dialog').should('be.visible');
    cy.get('#transfer-confirm-title').should('contain.text', 'Xác nhận chuyển tiền');
    cy.get('.confirm-summary').within(() => {
      cy.contains('.confirm-row', 'Từ ví').should('contain.text', 'Tiền mặt');
      cy.contains('.confirm-row', 'Đến ví').should('contain.text', 'Vietcombank');
      cy.contains('.confirm-row', 'Số tiền').should('contain.text', '500.000');
      cy.contains('.confirm-row', 'Ghi chú').should('contain.text', 'Chuyển tiền sinh hoạt');
    });
  });

  it('TC_TF_13: Bấm Hủy trên modal xác nhận sẽ đóng modal và không gọi API chuyển tiền', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer').as('transferRequest');
    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('250000');
    cy.get('button.transfer-submit-btn').click();

    cy.get('button.confirm-cancel-btn').click();

    cy.get('.transfer-confirm-dialog').should('not.exist');
    cy.get(AMOUNT_INPUT).should('have.value', '250.000');
    cy.get('@transferRequest.all').should('have.length', 0);
  });

  it('TC_TF_14: Xác nhận chuyển tiền thành công, hiển thị thông báo và cập nhật lại số dư hai ví', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      wallets = wallets.map((w) => {
        if (w.walletId === 1) return { ...w, balance: 1000000 };
        if (w.walletId === 2) return { ...w, balance: 5500000 };
        return w;
      });

      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'Chuyển tiền giữa hai ví thành công',
          data: {
            transaction: {
              transactionId: 101,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: 2,
              destinationWalletName: 'Vietcombank',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 500000,
              transactionDate: '2026-12-10T10:00:00',
              note: 'Rút quỹ chung',
            },
            sourceWalletId: 1,
            sourceWalletName: 'Tiền mặt',
            sourceWalletBalance: 1000000,
            destinationWalletId: 2,
            destinationWalletName: 'Vietcombank',
            destinationWalletBalance: 5500000,
          },
        },
      });
    }).as('transferSuccess');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('500000');
    cy.get(NOTE_INPUT).type('Rút quỹ chung');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferSuccess');
    cy.wait('@getWallets');

    cy.get('.transfer-confirm-dialog').should('not.exist');
    cy.get('.transfer-feedback.feedback-success').should(
      'contain.text',
      'Đã chuyển 500.000 đ từ "Tiền mặt" sang "Vietcombank".',
    );
    cy.get(AMOUNT_INPUT).should('have.value', '');
    cy.contains('.wallet-item', 'Tiền mặt').should('contain.text', '1.000.000');
    cy.contains('.wallet-item', 'Vietcombank').should('contain.text', '5.500.000');
  });

  it('TC_TF_15: Chuyển tiền không nhập ghi chú vẫn thành công và ẩn dòng Ghi chú trên modal', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      expect(req.body.note).to.be.undefined;
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'Thành công',
          data: {
            transaction: {
              transactionId: 102,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: 2,
              destinationWalletName: 'Vietcombank',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 200000,
              transactionDate: '2026-12-10T10:00:00',
              note: null,
            },
            sourceWalletId: 1,
            sourceWalletName: 'Tiền mặt',
            sourceWalletBalance: 1300000,
            destinationWalletId: 2,
            destinationWalletName: 'Vietcombank',
            destinationWalletBalance: 5200000,
          },
        },
      });
    }).as('transferNoNote');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('200000');
    cy.get('button.transfer-submit-btn').click();

    cy.get('.confirm-summary').should('not.contain.text', 'Ghi chú');
    cy.get('button.confirm-submit-btn').click();
    cy.wait('@transferNoNote');
    cy.get('.transfer-feedback.feedback-success').should('be.visible');
  });

  it('TC_TF_16: Tự động trim khoảng trắng đầu cuối của ghi chú trước khi gửi payload', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      expect(req.body.note).to.equal('Tiền nhà tháng 12');
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'Thành công',
          data: {
            transaction: {
              transactionId: 103,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: 2,
              destinationWalletName: 'Vietcombank',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 100000,
              transactionDate: '2026-12-10T10:00:00',
              note: 'Tiền nhà tháng 12',
            },
            sourceWalletId: 1,
            sourceWalletName: 'Tiền mặt',
            sourceWalletBalance: 1400000,
            destinationWalletId: 2,
            destinationWalletName: 'Vietcombank',
            destinationWalletBalance: 5100000,
          },
        },
      });
    }).as('transferTrimmedNote');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get(NOTE_INPUT).type('   Tiền nhà tháng 12   ');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferTrimmedNote');
  });

  it('TC_TF_17: Cho phép chuyển toàn bộ số dư ví nguồn (số dư sau chuyển bằng 0)', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      expect(req.body.amount).to.equal(1500000);
      wallets = wallets.map((w) => {
        if (w.walletId === 1) return { ...w, balance: 0 };
        if (w.walletId === 2) return { ...w, balance: 6500000 };
        return w;
      });
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'Chuyển hết số dư thành công',
          data: {
            transaction: {
              transactionId: 104,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: 2,
              destinationWalletName: 'Vietcombank',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 1500000,
              transactionDate: '2026-12-10T10:00:00',
              note: null,
            },
            sourceWalletId: 1,
            sourceWalletName: 'Tiền mặt',
            sourceWalletBalance: 0,
            destinationWalletId: 2,
            destinationWalletName: 'Vietcombank',
            destinationWalletBalance: 6500000,
          },
        },
      });
    }).as('transferAllBalance');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('1500000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferAllBalance');
    cy.wait('@getWallets');
    cy.contains('.wallet-item', 'Tiền mặt').should('contain.text', '0');
    cy.contains('.wallet-item', 'Vietcombank').should('contain.text', '6.500.000');
  });

  it('TC_TF_18: Vô hiệu hóa nút xác nhận và hiển thị trạng thái Đang chuyển khi API chưa phản hồi', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      delay: 600,
      statusCode: 201,
      body: {
        code: 201,
        message: 'Thành công',
        data: {
          transaction: {
            transactionId: 105,
            walletId: 1,
            walletName: 'Tiền mặt',
            destinationWalletId: 2,
            destinationWalletName: 'Vietcombank',
            categoryId: null,
            categoryName: null,
            transactionType: 'TRANSFER',
            amount: 100000,
            transactionDate: '2026-12-10T10:00:00',
            note: null,
          },
          sourceWalletId: 1,
          sourceWalletName: 'Tiền mặt',
          sourceWalletBalance: 1400000,
          destinationWalletId: 2,
          destinationWalletName: 'Vietcombank',
          destinationWalletBalance: 5100000,
        },
      },
    }).as('transferSlow');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.get('button.confirm-submit-btn').should('be.disabled').and('contain.text', 'Đang chuyển...');
    cy.get('button.confirm-cancel-btn').should('be.disabled');
    cy.wait('@transferSlow');
  });

  it('TC_TF_19: Kiểm tra payload JSON gửi lên POST /api/v1/transactions/transfer chính xác', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      expect(req.body).to.deep.include({
        sourceWalletId: 1,
        destinationWalletId: 2,
        amount: 350000,
        note: 'Đóng quỹ lớp',
      });
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'OK',
          data: {
            transaction: {
              transactionId: 106,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: 2,
              destinationWalletName: 'Vietcombank',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 350000,
              transactionDate: '2026-12-10T10:00:00',
              note: 'Đóng quỹ lớp',
            },
            sourceWalletId: 1,
            sourceWalletName: 'Tiền mặt',
            sourceWalletBalance: 1150000,
            destinationWalletId: 2,
            destinationWalletName: 'Vietcombank',
            destinationWalletBalance: 5350000,
          },
        },
      });
    }).as('verifyPayload');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('350000');
    cy.get(NOTE_INPUT).type('Đóng quỹ lớp');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@verifyPayload');
  });

  it('TC_TF_20: Request chuyển tiền luôn đính kèm header Authorization Bearer token', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      expect(req.headers.authorization).to.equal('Bearer mock-jwt-token-12345');
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'OK',
          data: {
            transaction: {
              transactionId: 107,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: 2,
              destinationWalletName: 'Vietcombank',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 50000,
              transactionDate: '2026-12-10T10:00:00',
              note: null,
            },
            sourceWalletId: 1,
            sourceWalletName: 'Tiền mặt',
            sourceWalletBalance: 1450000,
            destinationWalletId: 2,
            destinationWalletName: 'Vietcombank',
            destinationWalletBalance: 5050000,
          },
        },
      });
    }).as('verifyAuthHeader');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('50000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@verifyAuthHeader');
  });

  it('TC_TF_21: Chuyển tiền giữa ví tiền mặt (CASH) và ví điện tử MoMo (MOMO)', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      expect(req.body.sourceWalletId).to.equal(1);
      expect(req.body.destinationWalletId).to.equal(3);
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'Thành công',
          data: {
            transaction: {
              transactionId: 108,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: 3,
              destinationWalletName: 'Ví MoMo',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 300000,
              transactionDate: '2026-12-10T10:00:00',
              note: null,
            },
            sourceWalletId: 1,
            sourceWalletName: 'Tiền mặt',
            sourceWalletBalance: 1200000,
            destinationWalletId: 3,
            destinationWalletName: 'Ví MoMo',
            destinationWalletBalance: 1100000,
          },
        },
      });
    }).as('transferCashToMomo');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(3);
    cy.get(AMOUNT_INPUT).type('300000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferCashToMomo');
    cy.get('.transfer-feedback.feedback-success').should('contain.text', 'Ví MoMo');
  });

  it('TC_TF_22: Tổng số dư tất cả ví đang hoạt động được bảo toàn sau khi chuyển tiền nội bộ', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      wallets = wallets.map((w) => {
        if (w.walletId === 2) return { ...w, balance: 4000000 };
        if (w.walletId === 3) return { ...w, balance: 1800000 };
        return w;
      });
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'OK',
          data: {
            transaction: {
              transactionId: 109,
              walletId: 2,
              walletName: 'Vietcombank',
              destinationWalletId: 3,
              destinationWalletName: 'Ví MoMo',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 1000000,
              transactionDate: '2026-12-10T10:00:00',
              note: null,
            },
            sourceWalletId: 2,
            sourceWalletName: 'Vietcombank',
            sourceWalletBalance: 4000000,
            destinationWalletId: 3,
            destinationWalletName: 'Ví MoMo',
            destinationWalletBalance: 1800000,
          },
        },
      });
    }).as('transferPreserveTotal');

    visitWallets();
    cy.get('.balance-banner-copy strong').should('contain.text', '7.300.000');

    cy.get(SRC_SELECT).select(2);
    cy.get(DST_SELECT).select(3);
    cy.get(AMOUNT_INPUT).type('1000000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferPreserveTotal');
    cy.wait('@getWallets');
    cy.get('.balance-banner-copy strong').should('contain.text', '7.300.000');
  });

  it('TC_TF_23: Hiển thị thông báo lỗi từ Backend khi API trả 400 (Số dư không đủ)', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 400,
      body: {
        code: 400,
        message: 'Số dư ví nguồn không đủ để thực hiện giao dịch',
        data: null,
      },
    }).as('transferInsufficientApi');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('500000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferInsufficientApi');
    cy.get('.transfer-confirm-dialog').should('not.exist');
    cy.get('.transfer-feedback.feedback-error').should(
      'contain.text',
      'Số dư ví nguồn không đủ để thực hiện giao dịch',
    );
  });

  it('TC_TF_24: Hiển thị thông báo lỗi 400 khi Backend báo ví nguồn và ví đích trùng nhau', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 400,
      body: {
        code: 400,
        message: 'Ví nguồn và ví đích không được trùng nhau',
        data: null,
      },
    }).as('transferSameWalletApi');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferSameWalletApi');
    cy.get('.transfer-feedback.feedback-error').should(
      'contain.text',
      'Ví nguồn và ví đích không được trùng nhau',
    );
  });

  it('TC_TF_25: Hiển thị thông báo lỗi 400 khi ví nguồn hoặc ví đích đã ngừng hoạt động trên server', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 400,
      body: {
        code: 400,
        message: 'Ví đã ngừng hoạt động, không thể thực hiện chuyển tiền',
        data: null,
      },
    }).as('transferInactiveWallet');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferInactiveWallet');
    cy.get('.transfer-feedback.feedback-error').should('contain.text', 'Ví đã ngừng hoạt động');
  });

  it('TC_TF_26: Hiển thị thông báo lỗi 404 khi không tìm thấy ví nguồn hoặc ví đích', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 404,
      body: {
        code: 404,
        message: 'Không tìm thấy ví đích trong hệ thống',
        data: null,
      },
    }).as('transferNotFound');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferNotFound');
    cy.get('.transfer-feedback.feedback-error').should('contain.text', 'Không tìm thấy ví đích');
  });

  it('TC_TF_27: Hiển thị thông báo lỗi 403 khi ví không thuộc quyền sở hữu của người dùng', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 403,
      body: {
        code: 403,
        message: 'Bạn không có quyền truy cập ví này',
        data: null,
      },
    }).as('transferForbidden');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferForbidden');
    cy.get('.transfer-feedback.feedback-error').should('contain.text', 'Bạn không có quyền truy cập ví này');
  });

  it('TC_TF_28: Tự động đăng xuất và chuyển hướng về /login khi API chuyển tiền trả 401', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 401,
      body: {
        code: 401,
        message: 'Phiên đăng nhập đã hết hạn',
        data: null,
      },
    }).as('transferUnauthorized');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferUnauthorized');
    cy.url().should('include', '/login');
  });

  it('TC_TF_29: Hiển thị thông báo fallback khi gặp lỗi 500 hoặc lỗi mạng', () => {
    cy.intercept('POST', '**/api/v1/transactions/transfer', {
      statusCode: 500,
      body: {},
    }).as('transferServerError');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('100000');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferServerError');
    cy.get('.transfer-feedback.feedback-error').should(
      'contain.text',
      'Chuyển tiền thất bại. Vui lòng thử lại.',
    );
  });

  it('TC_TF_30: Giữ nguyên dữ liệu form sau khi lỗi API để người dùng chỉnh sửa và gửi lại thành công', () => {
    let attempt = 0;
    cy.intercept('POST', '**/api/v1/transactions/transfer', (req) => {
      attempt += 1;
      if (attempt === 1) {
        req.reply({
          statusCode: 500,
          body: { code: 500, message: 'Lỗi tạm thời', data: null },
        });
        return;
      }
      req.reply({
        statusCode: 201,
        body: {
          code: 201,
          message: 'Thành công',
          data: {
            transaction: {
              transactionId: 110,
              walletId: 1,
              walletName: 'Tiền mặt',
              destinationWalletId: 2,
              destinationWalletName: 'Vietcombank',
              categoryId: null,
              categoryName: null,
              transactionType: 'TRANSFER',
              amount: 200000,
              transactionDate: '2026-12-10T10:00:00',
              note: 'Thử lại',
            },
            sourceWalletId: 1,
            sourceWalletName: 'Tiền mặt',
            sourceWalletBalance: 1300000,
            destinationWalletId: 2,
            destinationWalletName: 'Vietcombank',
            destinationWalletBalance: 5200000,
          },
        },
      });
    }).as('transferRetry');

    visitWallets();

    cy.get(SRC_SELECT).select(1);
    cy.get(DST_SELECT).select(2);
    cy.get(AMOUNT_INPUT).type('200000');
    cy.get(NOTE_INPUT).type('Thử lại');
    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();

    cy.wait('@transferRetry');
    cy.get('.transfer-feedback.feedback-error').should('contain.text', 'Lỗi tạm thời');
    cy.get(AMOUNT_INPUT).should('have.value', '200.000');
    cy.get(NOTE_INPUT).should('have.value', 'Thử lại');

    cy.get('button.transfer-submit-btn').click();
    cy.get('button.confirm-submit-btn').click();
    cy.wait('@transferRetry');
    cy.get('.transfer-feedback.feedback-success').should('contain.text', 'Đã chuyển 200.000 đ');
  });
});

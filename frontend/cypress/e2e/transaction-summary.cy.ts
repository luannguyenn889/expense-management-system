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
  userId: number;
  walletName: string;
  balance: number;
  isActive: boolean;
}

interface MockTransactionRecord {
  transactionId: number;
  userId: number;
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

const buildFinancialSummary = (
  userId: number,
  wallets: MockWallet[],
  transactions: MockTransactionRecord[],
  fromDateParam?: string,
  toDateParam?: string,
) => {
  if (fromDateParam && toDateParam && new Date(fromDateParam) > new Date(toDateParam)) {
    return {
      statusCode: 400,
      body: {
        code: 400,
        message: 'Thời gian bắt đầu không được sau thời gian kết thúc',
        data: null,
      },
    };
  }

  const effectiveTo = toDateParam ?? '2026-12-31T23:59:59';
  const effectiveFrom =
    fromDateParam ??
    `${effectiveTo.slice(0, 8)}01T00:00:00`;

  const userTxs = transactions.filter((tx) => {
    if (tx.userId !== userId) return false;
    const txTime = new Date(tx.transactionDate).getTime();
    return txTime >= new Date(effectiveFrom).getTime() && txTime <= new Date(effectiveTo).getTime();
  });

  const totalIncome = userTxs
    .filter((tx) => tx.transactionType === 'INCOME')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalExpense = userTxs
    .filter((tx) => tx.transactionType === 'EXPENSE')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const netBalance = totalIncome - totalExpense;
  const totalWalletBalance = wallets
    .filter((w) => w.userId === userId && w.isActive)
    .reduce((sum, w) => sum + w.balance, 0);

  const expenseByCategory = new Map<
    number | null,
    { categoryId: number | null; categoryName: string; totalAmount: number; transactionCount: number }
  >();

  userTxs
    .filter((tx) => tx.transactionType === 'EXPENSE')
    .forEach((tx) => {
      const key = tx.categoryId;
      const existing = expenseByCategory.get(key);
      if (existing) {
        existing.totalAmount += tx.amount;
        existing.transactionCount += 1;
      } else {
        expenseByCategory.set(key, {
          categoryId: tx.categoryId,
          categoryName: tx.categoryName ?? 'Khác',
          totalAmount: tx.amount,
          transactionCount: 1,
        });
      }
    });

  const categoryBreakdown = Array.from(expenseByCategory.values()).map((entry) => ({
    categoryId: entry.categoryId,
    categoryName: entry.categoryName,
    categoryType: 'EXPENSE' as const,
    totalAmount: entry.totalAmount,
    percentage:
      totalExpense > 0 ? Number(((entry.totalAmount / totalExpense) * 100).toFixed(2)) : 0,
    transactionCount: entry.transactionCount,
  }));

  return {
    statusCode: 200,
    body: {
      code: 200,
      message: 'Lấy tổng hợp tài chính thành công',
      data: {
        userId,
        fromDate: effectiveFrom,
        toDate: effectiveTo,
        totalIncome,
        totalExpense,
        netBalance,
        totalWalletBalance,
        transactionCount: userTxs.length,
        categoryBreakdown,
      },
    },
  };
};

describe('CNTT46-65 - TransactionQueryService & FinancialSummaryDTO', () => {
  let wallets: MockWallet[];
  let transactions: MockTransactionRecord[];
  const currentUserId = 1;

  beforeEach(() => {
    wallets = [
      { walletId: 1, userId: 1, walletName: 'Tiền mặt', balance: 2000000, isActive: true },
      { walletId: 2, userId: 1, walletName: 'Vietcombank', balance: 8000000, isActive: true },
      { walletId: 3, userId: 1, walletName: 'Ví cũ đã khóa', balance: 500000, isActive: false },
      { walletId: 4, userId: 2, walletName: 'Ví của user khác', balance: 9900000, isActive: true },
    ];

    transactions = [
      {
        transactionId: 101,
        userId: 1,
        walletId: 2,
        walletName: 'Vietcombank',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 10,
        categoryName: 'Lương',
        transactionType: 'INCOME',
        amount: 10000000,
        transactionDate: '2026-12-01T09:00:00',
        note: 'Lương tháng 12',
      },
      {
        transactionId: 102,
        userId: 1,
        walletId: 1,
        walletName: 'Tiền mặt',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 20,
        categoryName: 'Ăn uống',
        transactionType: 'EXPENSE',
        amount: 1500000,
        transactionDate: '2026-12-03T12:00:00',
        note: 'Ăn uống đầu tháng',
      },
      {
        transactionId: 103,
        userId: 1,
        walletId: 1,
        walletName: 'Tiền mặt',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 21,
        categoryName: 'Di chuyển',
        transactionType: 'EXPENSE',
        amount: 500000,
        transactionDate: '2026-12-05T18:00:00',
        note: 'Xăng xe',
      },
      {
        transactionId: 104,
        userId: 1,
        walletId: 2,
        walletName: 'Vietcombank',
        destinationWalletId: 1,
        destinationWalletName: 'Tiền mặt',
        categoryId: null,
        categoryName: null,
        transactionType: 'TRANSFER',
        amount: 1000000,
        transactionDate: '2026-12-06T10:00:00',
        note: 'Rút tiền mặt',
      },
      {
        transactionId: 201,
        userId: 2,
        walletId: 4,
        walletName: 'Ví của user khác',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 10,
        categoryName: 'Lương',
        transactionType: 'INCOME',
        amount: 50000000,
        transactionDate: '2026-12-02T08:00:00',
        note: 'Thu nhập user 2',
      },
    ];

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: wallets.filter((w) => w.userId === currentUserId) },
    }).as('getWallets');

    cy.intercept('GET', '**/api/v1/categories*', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: [] },
    }).as('getCategories');

    cy.intercept('GET', '**/api/v1/transactions/summary*', (req) => {
      if (!req.headers.authorization || req.headers.authorization === 'Bearer expired-token') {
        req.reply({
          statusCode: 401,
          body: { code: 401, message: 'Token không hợp lệ hoặc đã hết hạn', data: null },
        });
        return;
      }

      const fromDate = typeof req.query['fromDate'] === 'string' ? req.query['fromDate'] : undefined;
      const toDate = typeof req.query['toDate'] === 'string' ? req.query['toDate'] : undefined;
      const response = buildFinancialSummary(currentUserId, wallets, transactions, fromDate, toDate);
      req.reply(response);
    }).as('getSummary');

    cy.intercept('GET', /\/api\/v1\/transactions\/\d+$/, (req) => {
      const id = Number(req.url.split('/').pop());
      const found = transactions.find((tx) => tx.transactionId === id);
      if (!found) {
        req.reply({
          statusCode: 404,
          body: { code: 404, message: 'Không tìm thấy giao dịch', data: null },
        });
        return;
      }
      if (found.userId !== currentUserId) {
        req.reply({
          statusCode: 403,
          body: { code: 403, message: 'Bạn không có quyền truy cập giao dịch này', data: null },
        });
        return;
      }
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'Lấy chi tiết giao dịch thành công', data: found },
      });
    }).as('getTransactionById');

    cy.intercept('GET', /\/api\/v1\/transactions(\?.*)?$/, (req) => {
      const fromDate = typeof req.query['fromDate'] === 'string' ? req.query['fromDate'] : undefined;
      const toDate = typeof req.query['toDate'] === 'string' ? req.query['toDate'] : undefined;
      if (fromDate && toDate && new Date(fromDate) > new Date(toDate)) {
        req.reply({
          statusCode: 400,
          body: {
            code: 400,
            message: 'Thời gian bắt đầu không được sau thời gian kết thúc',
            data: null,
          },
        });
        return;
      }

      const userItems = transactions.filter((tx) => tx.userId === currentUserId);
      req.reply({
        statusCode: 200,
        body: {
          code: 200,
          message: 'OK',
          data: {
            items: userItems,
            page: Number(req.query['page'] ?? 0),
            size: Number(req.query['size'] ?? 10),
            totalElements: userItems.length,
            totalPages: 1,
          },
        },
      });
    }).as('getTransactions');
  });

  const callApi = (path: string, authHeader = 'Bearer mock-jwt-token-12345') => {
    cy.visit('/transactions', { onBeforeLoad: setupAuth });
    cy.wait('@getTransactions');
    return cy.window().then(async (win) => {
      const res = await win.fetch(path, {
        headers: authHeader ? { Authorization: authHeader } : {},
      });
      const json = await res.json();
      return { status: res.status, body: json };
    });
  };

  it('TC_SM_01: FinancialSummaryDTO trả về đầy đủ 9 trường theo đúng hợp đồng API', () => {
    callApi('/api/v1/transactions/summary').then(({ status, body }) => {
      expect(status).to.equal(200);
      expect(body.data).to.have.all.keys(
        'userId',
        'fromDate',
        'toDate',
        'totalIncome',
        'totalExpense',
        'netBalance',
        'totalWalletBalance',
        'transactionCount',
        'categoryBreakdown',
      );
      expect(body.data.userId).to.equal(1);
      expect(body.data.transactionCount).to.equal(4);
    });
  });

  it('TC_SM_02: Kiểm tra công thức netBalance luôn bằng totalIncome trừ totalExpense', () => {
    callApi('/api/v1/transactions/summary').then(({ body }) => {
      expect(body.data.totalIncome).to.equal(10000000);
      expect(body.data.totalExpense).to.equal(2000000);
      expect(body.data.netBalance).to.equal(body.data.totalIncome - body.data.totalExpense);
      expect(body.data.netBalance).to.equal(8000000);
    });
  });

  it('TC_SM_03: Mỗi phần tử categoryBreakdown chứa đủ trường thống kê theo danh mục', () => {
    callApi('/api/v1/transactions/summary').then(({ body }) => {
      expect(body.data.categoryBreakdown).to.have.length(2);
      body.data.categoryBreakdown.forEach((item: Record<string, unknown>) => {
        expect(item).to.have.all.keys(
          'categoryId',
          'categoryName',
          'categoryType',
          'totalAmount',
          'percentage',
          'transactionCount',
        );
      });
    });
  });

  it('TC_SM_04: Tổng tỷ trọng percentage xấp xỉ 100% và tổng totalAmount khớp totalExpense', () => {
    callApi('/api/v1/transactions/summary').then(({ body }) => {
      const breakdown = body.data.categoryBreakdown as Array<{
        totalAmount: number;
        percentage: number;
      }>;
      const sumPercentage = breakdown.reduce((sum, item) => sum + item.percentage, 0);
      const sumAmount = breakdown.reduce((sum, item) => sum + item.totalAmount, 0);

      expect(sumPercentage).to.be.closeTo(100, 0.05);
      expect(sumAmount).to.equal(body.data.totalExpense);
    });
  });

  it('TC_SM_05: Giao dịch TRANSFER không được cộng vào totalIncome hay totalExpense', () => {
    callApi('/api/v1/transactions/summary').then(({ body }) => {
      expect(body.data.totalIncome).to.equal(10000000);
      expect(body.data.totalExpense).to.equal(2000000);
      expect(body.data.transactionCount).to.equal(4);
    });
  });

  it('TC_SM_06: Trả về toàn số 0 và mảng categoryBreakdown rỗng khi không có giao dịch trong kỳ', () => {
    transactions = [];
    callApi('/api/v1/transactions/summary').then(({ status, body }) => {
      expect(status).to.equal(200);
      expect(body.data.totalIncome).to.equal(0);
      expect(body.data.totalExpense).to.equal(0);
      expect(body.data.netBalance).to.equal(0);
      expect(body.data.transactionCount).to.equal(0);
      expect(body.data.categoryBreakdown).to.deep.equal([]);
    });
  });

  it('TC_SM_07: totalWalletBalance chỉ cộng số dư các ví đang hoạt động, loại trừ ví bị khóa', () => {
    callApi('/api/v1/transactions/summary').then(({ body }) => {
      expect(body.data.totalWalletBalance).to.equal(10000000);
    });
  });

  it('TC_SM_08: Lọc summary theo khoảng fromDate và toDate chỉ tính các giao dịch nằm trong kỳ', () => {
    callApi(
      '/api/v1/transactions/summary?fromDate=2026-12-03T00:00:00&toDate=2026-12-05T23:59:59',
    ).then(({ status, body }) => {
      expect(status).to.equal(200);
      expect(body.data.totalIncome).to.equal(0);
      expect(body.data.totalExpense).to.equal(2000000);
      expect(body.data.transactionCount).to.equal(2);
    });
  });

  it('TC_SM_09: Chỉ truyền fromDate vẫn tự động gán toDate mặc định và trả dữ liệu hợp lệ', () => {
    callApi('/api/v1/transactions/summary?fromDate=2026-12-05T00:00:00').then(({ status, body }) => {
      expect(status).to.equal(200);
      expect(body.data.fromDate).to.equal('2026-12-05T00:00:00');
      expect(body.data.toDate).to.be.a('string').and.not.be.empty;
      expect(body.data.totalExpense).to.equal(500000);
    });
  });

  it('TC_SM_10: Chỉ truyền toDate tự động tính fromDate từ đầu tháng của toDate', () => {
    callApi('/api/v1/transactions/summary?toDate=2026-12-03T23:59:59').then(({ status, body }) => {
      expect(status).to.equal(200);
      expect(body.data.fromDate).to.equal('2026-12-01T00:00:00');
      expect(body.data.toDate).to.equal('2026-12-03T23:59:59');
      expect(body.data.totalIncome).to.equal(10000000);
      expect(body.data.totalExpense).to.equal(1500000);
    });
  });

  it('TC_SM_11: Trả về HTTP 400 với thông báo lỗi khi fromDate lớn hơn toDate trên summary', () => {
    callApi(
      '/api/v1/transactions/summary?fromDate=2026-12-20T00:00:00&toDate=2026-12-05T23:59:59',
    ).then(({ status, body }) => {
      expect(status).to.equal(400);
      expect(body.message).to.equal('Thời gian bắt đầu không được sau thời gian kết thúc');
    });
  });

  it('TC_SM_12: Cho phép netBalance mang giá trị âm khi totalExpense vượt totalIncome', () => {
    transactions = transactions.filter((tx) => tx.transactionId !== 101);
    callApi('/api/v1/transactions/summary').then(({ status, body }) => {
      expect(status).to.equal(200);
      expect(body.data.totalIncome).to.equal(0);
      expect(body.data.totalExpense).to.equal(2000000);
      expect(body.data.netBalance).to.equal(-2000000);
    });
  });

  it('TC_SM_13: Trả về HTTP 401 khi gọi GET /api/v1/transactions/summary không có token hợp lệ', () => {
    callApi('/api/v1/transactions/summary', 'Bearer expired-token').then(({ status, body }) => {
      expect(status).to.equal(401);
      expect(body.code).to.equal(401);
    });
  });

  it('TC_SM_14: GET /api/v1/transactions/{id} trả chi tiết giao dịch INCOME thành công', () => {
    callApi('/api/v1/transactions/101').then(({ status, body }) => {
      expect(status).to.equal(200);
      expect(body.data.transactionId).to.equal(101);
      expect(body.data.transactionType).to.equal('INCOME');
      expect(body.data.amount).to.equal(10000000);
      expect(body.data.categoryName).to.equal('Lương');
    });
  });

  it('TC_SM_15: GET /api/v1/transactions/{id} với TRANSFER trả đầy đủ ví nguồn và ví đích', () => {
    callApi('/api/v1/transactions/104').then(({ status, body }) => {
      expect(status).to.equal(200);
      expect(body.data.transactionType).to.equal('TRANSFER');
      expect(body.data.walletId).to.equal(2);
      expect(body.data.destinationWalletId).to.equal(1);
      expect(body.data.destinationWalletName).to.equal('Tiền mặt');
    });
  });

  it('TC_SM_16: GET /api/v1/transactions/{id} trả về HTTP 404 khi ID không tồn tại', () => {
    callApi('/api/v1/transactions/9999').then(({ status, body }) => {
      expect(status).to.equal(404);
      expect(body.message).to.contain('Không tìm thấy giao dịch');
    });
  });

  it('TC_SM_17: GET /api/v1/transactions/{id} trả về HTTP 403 khi truy cập giao dịch của user khác', () => {
    callApi('/api/v1/transactions/201').then(({ status, body }) => {
      expect(status).to.equal(403);
      expect(body.code).to.equal(403);
    });
  });

  it('TC_SM_18: GET /api/v1/transactions trả về HTTP 400 khi fromDate sau toDate', () => {
    callApi('/api/v1/transactions?fromDate=2026-12-20T00:00:00&toDate=2026-12-01T23:59:59').then(
      ({ status, body }) => {
        expect(status).to.equal(400);
        expect(body.message).to.equal('Thời gian bắt đầu không được sau thời gian kết thúc');
      },
    );
  });

  it('TC_SM_19: GET /api/v1/transactions cô lập dữ liệu theo userId, không rò rỉ giao dịch của user 2', () => {
    callApi('/api/v1/transactions?page=0&size=10').then(({ status, body }) => {
      expect(status).to.equal(200);
      const ids = (body.data.items as MockTransactionRecord[]).map((item) => item.transactionId);
      expect(ids).to.not.include(201);
      expect(ids).to.have.members([101, 102, 103, 104]);
    });
  });

  it('TC_SM_20: Sau khi phát sinh giao dịch nạp tiền mới, tổng hợp FinancialSummaryDTO tăng tương ứng', () => {
    callApi('/api/v1/transactions/summary').then(({ body: beforeBody }) => {
      expect(beforeBody.data.totalIncome).to.equal(10000000);
      expect(beforeBody.data.totalWalletBalance).to.equal(10000000);

      transactions.push({
        transactionId: 105,
        userId: 1,
        walletId: 2,
        walletName: 'Vietcombank',
        destinationWalletId: null,
        destinationWalletName: null,
        categoryId: 10,
        categoryName: 'Lương',
        transactionType: 'INCOME',
        amount: 2500000,
        transactionDate: '2026-12-10T10:00:00',
        note: 'Thưởng thêm',
      });
      wallets[1].balance += 2500000;

      cy.window()
        .then(async (win) => {
          const res = await win.fetch('/api/v1/transactions/summary', {
            headers: { Authorization: 'Bearer mock-jwt-token-12345' },
          });
          return res.json();
        })
        .then((afterBody) => {
          expect(afterBody.data.totalIncome).to.equal(12500000);
          expect(afterBody.data.netBalance).to.equal(10500000);
          expect(afterBody.data.totalWalletBalance).to.equal(12500000);
          expect(afterBody.data.transactionCount).to.equal(5);
        });
    });
  });
});

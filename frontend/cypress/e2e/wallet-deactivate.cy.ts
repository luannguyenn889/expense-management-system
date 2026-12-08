describe('U2.4: E2E Automation Test - Ngừng Sử Dụng & Kích Hoạt Lại Ví', () => {
  const initialWallets = [
    { walletId: 1, walletName: 'Ví tiền mặt', balance: 500000, walletType: 'CASH', isActive: true },
    { walletId: 2, walletName: 'Ví Vietcombank', balance: 2000000, walletType: 'BANK_ACCOUNT', isActive: true },
    { walletId: 3, walletName: 'Ví MoMo', balance: 300000, walletType: 'MOMO', isActive: true },
    { walletId: 4, walletName: 'Ví dự phòng cũ', balance: 150000, walletType: 'CASH', isActive: false },
  ];

  const setupAuth = (win: Window) => {
    win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
    win.sessionStorage.setItem('expense-management-user-full-name', 'Nguyễn Văn A');
    win.sessionStorage.setItem('expense-management-username', 'nguyenvana');
  };

  beforeEach(() => {
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'Lấy danh sách ví thành công', data: initialWallets },
    }).as('getWallets');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getWallets', { timeout: 10000 });
  });

  // =========================================================
  // NHÓM 1: HIỂN THỊ TRẠNG THÁI & NÚT HÀNH ĐỘNG
  // =========================================================

  // TC_U2.4_01
  it('TC_U2.4_01_activeWallet_shouldDisplayActiveLabelAndDeactivateButton', () => {
    cy.contains('.wallet-item', 'Ví tiền mặt')
      .should('contain.text', 'Đang hoạt động')
      .find('button[aria-label="Ngừng sử dụng Ví tiền mặt"]')
      .should('be.visible')
      .and('contain.text', 'Ngừng sử dụng');
  });

  // TC_U2.4_02
  it('TC_U2.4_02_inactiveWallet_shouldDisplayInactiveLabelAndActivateButton', () => {
    cy.contains('.wallet-item', 'Ví dự phòng cũ')
      .should('contain.text', 'Đã tạm ngưng')
      .find('button[aria-label="Kích hoạt Ví dự phòng cũ"]')
      .should('be.visible')
      .and('contain.text', 'Kích hoạt');
  });

  // TC_U2.4_03
  it('TC_U2.4_03_activeWalletWithPositiveBalance_shouldAllowDeactivateAction', () => {
    cy.contains('.wallet-item', 'Ví Vietcombank')
      .should('contain.text', '2.000.000')
      .find('button[aria-label="Ngừng sử dụng Ví Vietcombank"]')
      .should('be.visible')
      .and('not.be.disabled');
  });

  // TC_U2.4_04
  it('TC_U2.4_04_inactiveWallet_shouldRemainVisibleInListWithPreservedBalance', () => {
    cy.contains('.wallet-item', 'Ví dự phòng cũ')
      .should('be.visible')
      .and('contain.text', '150.000')
      .and('contain.text', 'Đã tạm ngưng');
  });

  // TC_U2.4_05
  it('TC_U2.4_05_walletCount_shouldIncludeBothActiveAndInactiveWallets', () => {
    cy.get('.wallet-count').should('contain.text', '4');
    cy.get('.balance-wallet-count').should('contain.text', '4 ví');
    cy.get('.balance-banner-copy strong').should('contain.text', '2.800.000');
  });

  // =========================================================
  // NHÓM 2: HỘP THOẠI XÁC NHẬN & HỦY THAO TÁC
  // =========================================================

  // TC_U2.4_06
  it('TC_U2.4_06_clickDeactivate_shouldOpenConfirmationDialogWithPreservationNotice', () => {
    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();

    cy.get('#wallet-action-title').should('be.visible').and('contain.text', 'Ngừng sử dụng ví?');
    cy.get('.wallet-dialog-wallet-name').should('contain.text', 'Ví tiền mặt');
    cy.contains('Số dư và lịch sử giao dịch vẫn được giữ nguyên').should('be.visible');
    cy.get('.wallet-dialog-confirm').should('contain.text', 'Ngừng sử dụng');
  });

  // TC_U2.4_07
  it('TC_U2.4_07_clickActivate_shouldOpenActivateConfirmationDialog', () => {
    cy.get('button[aria-label="Kích hoạt Ví dự phòng cũ"]').click();

    cy.get('#wallet-action-title').should('be.visible').and('contain.text', 'Kích hoạt ví?');
    cy.get('.wallet-dialog-wallet-name').should('contain.text', 'Ví dự phòng cũ');
    cy.contains('Ví sẽ được kích hoạt lại và có thể sử dụng trong các giao dịch.').should('be.visible');
    cy.get('.wallet-dialog-confirm').should('contain.text', 'Kích hoạt');
  });

  // TC_U2.4_08
  it('TC_U2.4_08_deactivateDialog_clickClose_shouldCancelWithoutCallingApi', () => {
    cy.intercept('PATCH', '**/api/v1/wallets/*').as('patchStatus');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-close').click();

    cy.get('#wallet-action-title').should('not.exist');
    cy.contains('.wallet-item', 'Ví tiền mặt').should('contain.text', 'Đang hoạt động');
    cy.get('@patchStatus.all').should('have.length', 0);
  });

  // TC_U2.4_09
  it('TC_U2.4_09_activateDialog_clickClose_shouldCancelWithoutCallingApi', () => {
    cy.intercept('PATCH', '**/api/v1/wallets/*').as('patchStatus');

    cy.get('button[aria-label="Kích hoạt Ví dự phòng cũ"]').click();
    cy.get('.wallet-dialog-close').click();

    cy.get('#wallet-action-title').should('not.exist');
    cy.contains('.wallet-item', 'Ví dự phòng cũ').should('contain.text', 'Đã tạm ngưng');
    cy.get('@patchStatus.all').should('have.length', 0);
  });

  // TC_U2.4_10
  it('TC_U2.4_10_actionDialog_clickBackdrop_shouldCloseWithoutCallingApi', () => {
    cy.intercept('PATCH', '**/api/v1/wallets/*').as('patchStatus');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-backdrop').click('topLeft');

    cy.get('#wallet-action-title').should('not.exist');
    cy.get('@patchStatus.all').should('have.length', 0);
  });

  // TC_U2.4_11
  it('TC_U2.4_11_actionDialog_clickInsideDialog_shouldRemainOpen', () => {
    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-action-dialog').click();

    cy.get('#wallet-action-title').should('be.visible');
  });

  // TC_U2.4_12
  it('TC_U2.4_12_actionDialog_closeWalletAThenOpenWalletB_shouldDisplayWalletBName', () => {
    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-wallet-name').should('contain.text', 'Ví tiền mặt');
    cy.get('.wallet-dialog-close').click();

    cy.get('button[aria-label="Ngừng sử dụng Ví MoMo"]').click();
    cy.get('.wallet-dialog-wallet-name').should('contain.text', 'Ví MoMo');
  });

  // TC_U2.4_13
  it('TC_U2.4_13_actionDialog_whileProcessing_shouldShowLoadingTextAndDisableButtons', () => {
    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      delay: 400,
      statusCode: 200,
      body: { code: 200, message: 'OK', data: { ...initialWallets[0], isActive: false } },
    }).as('deactivateSlow');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.get('.wallet-dialog-confirm').should('be.disabled').and('contain.text', 'Đang xử lý...');
    cy.get('.wallet-dialog-close').should('be.disabled');

    cy.wait('@deactivateSlow');
    cy.wait('@reloadWallets');
  });

  // =========================================================
  // NHÓM 3: NGỪNG SỬ DỤNG VÍ THÀNH CÔNG & BẢO TOÀN DỮ LIỆU
  // =========================================================

  // TC_U2.4_14
  it('TC_U2.4_14_deactivateCashWallet_shouldPatchFalseAndMarkInactive', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/1', (req) => {
      expect(req.body).to.deep.equal({ isActive: false });
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[0] } });
    }).as('deactivate1');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivate1');
    cy.wait('@reloadWallets');
    cy.get('#wallet-action-title').should('not.exist');
    cy.contains('.wallet-item', 'Ví tiền mặt').should('contain.text', 'Đã tạm ngưng');
  });

  // TC_U2.4_15
  it('TC_U2.4_15_deactivateBankWallet_shouldKeepWalletTypeAndMarkInactive', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 2 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[1] },
    }).as('deactivate2');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví Vietcombank"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivate2');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví Vietcombank')
      .should('contain.text', 'Tài khoản ngân hàng')
      .and('contain.text', 'Đã tạm ngưng');
  });

  // TC_U2.4_16
  it('TC_U2.4_16_deactivateMomoWallet_shouldKeepWalletTypeAndMarkInactive', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 3 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/3', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[2] },
    }).as('deactivate3');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví MoMo"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivate3');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví MoMo')
      .should('contain.text', 'MoMo')
      .and('contain.text', 'Đã tạm ngưng');
  });

  // TC_U2.4_17
  it('TC_U2.4_17_afterDeactivate_buttonShouldSwitchToActivate', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('deactivate1');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivate1');
    cy.wait('@reloadWallets');
    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').should('not.exist');
    cy.get('button[aria-label="Kích hoạt Ví tiền mặt"]')
      .should('be.visible')
      .and('contain.text', 'Kích hoạt');
  });

  // TC_U2.4_18
  it('TC_U2.4_18_afterDeactivate_shouldPreserveIndividualWalletBalance', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('deactivate1');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivate1');
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví tiền mặt').should('contain.text', '500.000');
  });

  // TC_U2.4_19
  it('TC_U2.4_19_afterDeactivate_totalBalanceBannerShouldExcludeInactiveWalletBalance', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('deactivate1');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('.balance-banner-copy strong').should('contain.text', '2.800.000');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivate1');
    cy.wait('@reloadWallets');
    cy.get('.balance-banner-copy strong').should('contain.text', '2.300.000');
  });

  // TC_U2.4_20
  it('TC_U2.4_20_deactivateWalletWithZeroBalance_shouldKeepTotalBalanceUnchanged', () => {
    const walletsWithZero = [
      { walletId: 1, walletName: 'Ví chính', balance: 1000000, walletType: 'CASH', isActive: true },
      { walletId: 2, walletName: 'Ví rỗng', balance: 0, walletType: 'MOMO', isActive: true },
    ];
    const updatedWallets = walletsWithZero.map((w) =>
      w.walletId === 2 ? { ...w, isActive: false } : w,
    );

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: walletsWithZero },
    }).as('getZero');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getZero');

    cy.intercept('PATCH', '**/api/v1/wallets/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[1] },
    }).as('deactivateZero');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadZero');

    cy.get('button[aria-label="Ngừng sử dụng Ví rỗng"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivateZero');
    cy.wait('@reloadZero');
    cy.get('.balance-banner-copy strong').should('contain.text', '1.000.000');
    cy.contains('.wallet-item', 'Ví rỗng').should('contain.text', 'Đã tạm ngưng');
  });

  // TC_U2.4_21
  it('TC_U2.4_21_afterDeactivate_totalWalletCountShouldRemainUnchanged', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('deactivate1');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivate1');
    cy.wait('@reloadWallets');
    cy.get('.wallet-count').should('contain.text', '4');
    cy.get('.balance-wallet-count').should('contain.text', '4 ví');
  });

  // TC_U2.4_22
  it('TC_U2.4_22_afterDeactivate_statusShouldPersistAfterPageReload', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('deactivate1');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivate1');
    cy.wait('@reloadWallets');

    cy.reload();
    cy.wait('@reloadWallets');
    cy.contains('.wallet-item', 'Ví tiền mặt').should('contain.text', 'Đã tạm ngưng');
    cy.get('button[aria-label="Kích hoạt Ví tiền mặt"]').should('be.visible');
  });

  // =========================================================
  // NHÓM 4: KÍCH HOẠT LẠI VÍ & NGHIỆP VỤ ĐA VÍ
  // =========================================================

  // TC_U2.4_23
  it('TC_U2.4_23_activateWallet_shouldPatchTrueAndMarkActive', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 4 ? { ...w, isActive: true } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/4', (req) => {
      expect(req.body).to.deep.equal({ isActive: true });
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: updatedWallets[3] } });
    }).as('activate4');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Kích hoạt Ví dự phòng cũ"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@activate4');
    cy.wait('@reloadWallets');
    cy.get('#wallet-action-title').should('not.exist');
    cy.contains('.wallet-item', 'Ví dự phòng cũ').should('contain.text', 'Đang hoạt động');
  });

  // TC_U2.4_24
  it('TC_U2.4_24_afterActivate_totalBalanceShouldIncludeReactivatedWalletBalance', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 4 ? { ...w, isActive: true } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/4', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[3] },
    }).as('activate4');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('.balance-banner-copy strong').should('contain.text', '2.800.000');

    cy.get('button[aria-label="Kích hoạt Ví dự phòng cũ"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@activate4');
    cy.wait('@reloadWallets');
    cy.get('.balance-banner-copy strong').should('contain.text', '2.950.000');
  });

  // TC_U2.4_25
  it('TC_U2.4_25_afterActivate_buttonShouldSwitchBackToDeactivate', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 4 ? { ...w, isActive: true } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/4', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[3] },
    }).as('activate4');

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Kích hoạt Ví dự phòng cũ"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@activate4');
    cy.wait('@reloadWallets');
    cy.get('button[aria-label="Ngừng sử dụng Ví dự phòng cũ"]')
      .should('be.visible')
      .and('contain.text', 'Ngừng sử dụng');
  });

  // TC_U2.4_26
  it('TC_U2.4_26_deactivateThenReactivateSameWallet_shouldRestoreOriginalState', () => {
    const afterDeactivate = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: afterDeactivate[0] },
    }).as('deactivate1');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: afterDeactivate },
    }).as('reloadAfterDeactivate');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivate1');
    cy.wait('@reloadAfterDeactivate');
    cy.get('.balance-banner-copy strong').should('contain.text', '2.300.000');

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets[0] },
    }).as('reactivate1');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets },
    }).as('reloadAfterReactivate');

    cy.get('button[aria-label="Kích hoạt Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@reactivate1');
    cy.wait('@reloadAfterReactivate');

    cy.contains('.wallet-item', 'Ví tiền mặt').should('contain.text', 'Đang hoạt động');
    cy.get('.balance-banner-copy strong').should('contain.text', '2.800.000');
  });

  // TC_U2.4_27
  it('TC_U2.4_27_deactivateMultipleWalletsSequentially_shouldUpdateAllAndSumBalance', () => {
    const step1 = initialWallets.map((w) => (w.walletId === 1 ? { ...w, isActive: false } : w));
    const step2 = step1.map((w) => (w.walletId === 3 ? { ...w, isActive: false } : w));

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: step1[0] },
    }).as('deactivate1');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: step1 },
    }).as('reload1');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivate1');
    cy.wait('@reload1');

    cy.intercept('PATCH', '**/api/v1/wallets/3', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: step2[2] },
    }).as('deactivate3');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: step2 },
    }).as('reload2');

    cy.get('button[aria-label="Ngừng sử dụng Ví MoMo"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivate3');
    cy.wait('@reload2');

    cy.contains('.wallet-item', 'Ví tiền mặt').should('contain.text', 'Đã tạm ngưng');
    cy.contains('.wallet-item', 'Ví MoMo').should('contain.text', 'Đã tạm ngưng');
    cy.get('.balance-banner-copy strong').should('contain.text', '2.000.000');
  });

  // TC_U2.4_28
  it('TC_U2.4_28_deactivateLastActiveWallet_shouldShowZeroTotalBalanceAndKeepAllInList', () => {
    const oneActive = [
      { walletId: 1, walletName: 'Ví duy nhất', balance: 500000, walletType: 'CASH', isActive: true },
      { walletId: 2, walletName: 'Ví cũ', balance: 200000, walletType: 'MOMO', isActive: false },
    ];
    const allInactive = oneActive.map((w) => ({ ...w, isActive: false }));

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: oneActive },
    }).as('getOneActive');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getOneActive');

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: allInactive[0] },
    }).as('deactivateLast');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: allInactive },
    }).as('reloadAllInactive');

    cy.get('button[aria-label="Ngừng sử dụng Ví duy nhất"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivateLast');
    cy.wait('@reloadAllInactive');

    cy.get('.balance-banner-copy strong').should('contain.text', '0');
    cy.get('.wallet-count').should('contain.text', '2');
    cy.contains('.wallet-item', 'Ví duy nhất').should('contain.text', 'Đã tạm ngưng');
  });

  // =========================================================
  // NHÓM 5: ẢNH HƯỞNG TỚI CHUYỂN TIỀN NỘI BỘ & DASHBOARD
  // =========================================================

  // TC_U2.4_29
  it('TC_U2.4_29_inactiveWallet_shouldNotAppearInTransferDropdowns', () => {
    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]')
      .should('contain.text', 'Ví tiền mặt')
      .and('not.contain.text', 'Ví dự phòng cũ');
    cy.get('app-wallet-transfer-form select[formControlName="destinationWalletId"]').should(
      'not.contain.text',
      'Ví dự phòng cũ',
    );
  });

  // TC_U2.4_30
  it('TC_U2.4_30_afterDeactivate_walletShouldDisappearFromTransferDropdownImmediately', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 3 ? { ...w, isActive: false } : w,
    );

    cy.intercept('PATCH', '**/api/v1/wallets/3', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[2] },
    }).as('deactivate3');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').should(
      'contain.text',
      'Ví MoMo',
    );

    cy.get('button[aria-label="Ngừng sử dụng Ví MoMo"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivate3');
    cy.wait('@reloadWallets');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').should(
      'not.contain.text',
      'Ví MoMo',
    );
  });

  // TC_U2.4_31
  it('TC_U2.4_31_deactivateLeavingOnlyOneActiveWallet_shouldDisableTransferSection', () => {
    const twoActive = [
      { walletId: 1, walletName: 'Ví 1', balance: 500000, walletType: 'CASH', isActive: true },
      { walletId: 2, walletName: 'Ví 2', balance: 400000, walletType: 'MOMO', isActive: true },
    ];
    const oneActive = [twoActive[0], { ...twoActive[1], isActive: false }];

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: twoActive },
    }).as('getTwo');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getTwo');

    cy.intercept('PATCH', '**/api/v1/wallets/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: oneActive[1] },
    }).as('deactivate2');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: oneActive },
    }).as('reloadOne');

    cy.get('button[aria-label="Ngừng sử dụng Ví 2"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivate2');
    cy.wait('@reloadOne');

    cy.contains('Cần ít nhất 2 ví đang hoạt động để thực hiện chuyển tiền nội bộ.').should(
      'be.visible',
    );
  });

  // TC_U2.4_32
  it('TC_U2.4_32_reactivateSecondWallet_shouldReEnableTransferSection', () => {
    const oneActive = [
      { walletId: 1, walletName: 'Ví 1', balance: 500000, walletType: 'CASH', isActive: true },
      { walletId: 2, walletName: 'Ví 2', balance: 400000, walletType: 'MOMO', isActive: false },
    ];
    const twoActive = [oneActive[0], { ...oneActive[1], isActive: true }];

    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: oneActive },
    }).as('getOne');

    cy.visit('/wallets', { onBeforeLoad: setupAuth });
    cy.wait('@getOne');
    cy.contains('Cần ít nhất 2 ví đang hoạt động để thực hiện chuyển tiền nội bộ.').should(
      'be.visible',
    );

    cy.intercept('PATCH', '**/api/v1/wallets/2', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: twoActive[1] },
    }).as('activate2');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: twoActive },
    }).as('reloadTwo');

    cy.get('button[aria-label="Kích hoạt Ví 2"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@activate2');
    cy.wait('@reloadTwo');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]')
      .should('be.visible')
      .and('contain.text', 'Ví 2');
  });

  // TC_U2.4_33
  it('TC_U2.4_33_deactivateSelectedSourceWalletInTransferForm_shouldRemoveFromOptions', () => {
    const updatedWallets = initialWallets.map((w) =>
      w.walletId === 1 ? { ...w, isActive: false } : w,
    );

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').select('1: 1');

    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets[0] },
    }).as('deactivate1');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: updatedWallets },
    }).as('reloadWallets');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivate1');
    cy.wait('@reloadWallets');

    cy.get('app-wallet-transfer-form select[formControlName="sourceWalletId"]').should(
      'not.contain.text',
      'Ví tiền mặt',
    );
  });

  // TC_U2.4_34
  it('TC_U2.4_34_inactiveWallet_shouldStillAllowEditAction', () => {
    cy.contains('.wallet-item', 'Ví dự phòng cũ')
      .find('button[aria-label="Chỉnh sửa Ví dự phòng cũ"]')
      .should('be.visible')
      .click();

    cy.get('#wallet-edit-title').should('be.visible');
  });

  // TC_U2.4_35
  it('TC_U2.4_35_dashboard_shouldExcludeInactiveWalletsFromActiveCountAndTotalBalance', () => {
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: initialWallets },
    }).as('getDashboardWallets');

    cy.visit('/dashboard', { onBeforeLoad: setupAuth });
    cy.wait('@getDashboardWallets');

    cy.contains('2.800.000').should('be.visible');
    cy.contains('.summary-card', 'SỐ VÍ ĐANG QUẢN LÝ').find('.summary-value').should('contain.text', '4');
    cy.contains('.summary-card', 'VÍ ĐANG HOẠT ĐỘNG').find('.summary-value').should('contain.text', '3');
  });

  // =========================================================
  // NHÓM 6: XỬ LÝ THÔNG BÁO NGHIỆP VỤ & TƯƠNG TÁC KHÁC
  // =========================================================

  // TC_U2.4_36
  it('TC_U2.4_36_deactivate_whenApiRejectsWithBusinessMessage_shouldShowErrorAndKeepDialogOpen', () => {
    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 400,
      body: { code: 400, message: 'Không thể ngừng sử dụng ví này lúc này' },
    }).as('deactivateRejected');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();

    cy.wait('@deactivateRejected');
    cy.get('.wallet-dialog-error')
      .should('be.visible')
      .and('contain.text', 'Không thể ngừng sử dụng ví này lúc này');
    cy.get('#wallet-action-title').should('be.visible');
  });

  // TC_U2.4_37
  it('TC_U2.4_37_deactivate_afterError_closeAndReopenAnotherWallet_shouldClearOldError', () => {
    cy.intercept('PATCH', '**/api/v1/wallets/1', {
      statusCode: 400,
      body: { code: 400, message: 'Không thể ngừng sử dụng ví này lúc này' },
    }).as('deactivateRejected');

    cy.get('button[aria-label="Ngừng sử dụng Ví tiền mặt"]').click();
    cy.get('.wallet-dialog-confirm').click();
    cy.wait('@deactivateRejected');
    cy.get('.wallet-dialog-error').should('be.visible');

    cy.get('.wallet-dialog-close').click();
    cy.get('button[aria-label="Ngừng sử dụng Ví MoMo"]').click();
    cy.get('.wallet-dialog-error').should('not.exist');
  });

  // TC_U2.4_38
  it('TC_U2.4_38_createNewWallet_shouldKeepExistingInactiveWalletInactive', () => {
    const withNewWallet = [
      ...initialWallets,
      { walletId: 5, walletName: 'Ví Mới Tạo', balance: 100000, walletType: 'BANK_ACCOUNT', isActive: true },
    ];

    cy.intercept('POST', '**/api/v1/wallets', {
      statusCode: 201,
      body: { code: 201, message: 'OK', data: withNewWallet[4] },
    }).as('createWallet');
    cy.intercept('GET', '**/api/v1/wallets', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: withNewWallet },
    }).as('reloadWithNew');

    cy.get('app-wallet-create-form input[formControlName="walletName"]').type('Ví Mới Tạo');
    cy.get('app-wallet-create-form .amount-input input').clear().type('100000');
    cy.get('app-wallet-create-form button[type="submit"]').click();

    cy.wait('@createWallet');
    cy.wait('@reloadWithNew');
    cy.contains('.wallet-item', 'Ví dự phòng cũ').should('contain.text', 'Đã tạm ngưng');
    cy.contains('.wallet-item', 'Ví Mới Tạo').should('contain.text', 'Đang hoạt động');
  });
});

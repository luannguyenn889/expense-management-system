describe('U1.5: E2E Automation Test - Đổi Mật Khẩu Tài Khoản', () => {
  const initialUser = {
    userId: 1,
    fullName: 'Nguyễn Văn A',
    username: 'nguyenvana',
    email: 'vana@gmail.com',
    role: 'USER',
  };

  const openChangePasswordTab = () => {
    cy.contains('button', 'Đổi mật khẩu').click();
    cy.get('#profile-current-password').should('be.visible');
  };

  beforeEach(() => {
    cy.visit('/profile', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('expense-management-token', 'mock-jwt-token-12345');
        win.sessionStorage.setItem('expense-management-user-full-name', initialUser.fullName);
        win.sessionStorage.setItem('expense-management-username', initialUser.username);
        win.sessionStorage.setItem('expense-management-user-email', initialUser.email);
        win.sessionStorage.setItem('expense-management-user-role', initialUser.role);
      },
    });
    openChangePasswordTab();
  });

  // =========================================================
  // NHÓM 1: GIAO DIỆN, ĐIỀU HƯỚNG TAB & TRẠNG THÁI MẶC ĐỊNH
  // =========================================================

  // TC_U1.5_01
  it('TC_U1.5_01_changePassword_switchTab_shouldDisplayFormAndControls', () => {
    cy.get('#profile-form-title').should('contain.text', 'Đổi mật khẩu');
    cy.get('#profile-current-password').should('be.visible');
    cy.get('#profile-new-password').should('be.visible');
    cy.get('#profile-confirm-password').should('be.visible');
    cy.get('button.profile-cancel').should('be.visible').and('contain.text', 'Hủy');
    cy.get('button.profile-save').should('be.visible').and('contain.text', 'Đổi mật khẩu');
  });

  // TC_U1.5_02
  it('TC_U1.5_02_changePassword_inputsShouldBeMaskedAndEmptyByDefault', () => {
    cy.get('#profile-current-password').should('have.attr', 'type', 'password').and('have.value', '');
    cy.get('#profile-new-password').should('have.attr', 'type', 'password').and('have.value', '');
    cy.get('#profile-confirm-password').should('have.attr', 'type', 'password').and('have.value', '');
  });

  // TC_U1.5_03
  it('TC_U1.5_03_changePassword_switchBetweenTabs_shouldClearPreviousMessages', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: null },
    }).as('changePassOk');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();
    cy.wait('@changePassOk');
    cy.get('.profile-success').should('be.visible');

    cy.contains('button', 'Thông tin tài khoản').click();
    cy.get('.profile-success').should('not.exist');
    cy.contains('button', 'Đổi mật khẩu').click();
    cy.get('.profile-success').should('not.exist');
  });

  // TC_U1.5_04
  it('TC_U1.5_04_changePassword_whenUnauthenticated_shouldRedirectToLogin', () => {
    cy.visit('/profile', {
      onBeforeLoad(win) {
        win.sessionStorage.clear();
      },
    });
    cy.url().should('include', '/login');
  });

  // TC_U1.5_05
  it('TC_U1.5_05_changePassword_clickCancel_shouldResetFieldsAndNotCallApi', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('short');
    cy.get('#profile-confirm-password').type('mismatch');
    cy.get('button.profile-save').click();
    cy.contains('Mật khẩu mới phải có ít nhất 8 ký tự.').should('be.visible');

    cy.get('button.profile-cancel').click();

    cy.get('#profile-current-password').should('have.value', '');
    cy.get('#profile-new-password').should('have.value', '');
    cy.get('#profile-confirm-password').should('have.value', '');
    cy.contains('Mật khẩu mới phải có ít nhất 8 ký tự.').should('not.exist');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // =========================================================
  // NHÓM 2: LUỒNG ĐỔI MẬT KHẨU THÀNH CÔNG & API CONTRACT
  // =========================================================

  // TC_U1.5_06
  it('TC_U1.5_06_changePassword_withValidData_shouldCallApiWithTokenAndShowSuccess', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', (req) => {
      expect(req.headers.authorization).to.equal('Bearer mock-jwt-token-12345');
      expect(req.body).to.deep.equal({
        currentPassword: 'OldPass@123',
        newPassword: 'NewPass@123',
        confirmPassword: 'NewPass@123',
      });
      req.reply({
        statusCode: 200,
        body: { code: 200, message: 'Đổi mật khẩu thành công', data: null },
      });
    }).as('changePassSuccess');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.wait('@changePassSuccess');
    cy.get('.profile-success')
      .should('be.visible')
      .and('contain.text', 'Đổi mật khẩu thành công.');
  });

  // TC_U1.5_07
  it('TC_U1.5_07_changePassword_afterSuccess_shouldResetAllPasswordFields', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: null },
    }).as('changePassReset');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.wait('@changePassReset');
    cy.get('#profile-current-password').should('have.value', '');
    cy.get('#profile-new-password').should('have.value', '');
    cy.get('#profile-confirm-password').should('have.value', '');
  });

  // TC_U1.5_08
  it('TC_U1.5_08_changePassword_byPressingEnterKey_shouldSubmitSuccessfully', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: null },
    }).as('changePassEnter');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123{enter}');

    cy.wait('@changePassEnter');
    cy.get('.profile-success').should('be.visible').and('contain.text', 'Đổi mật khẩu thành công.');
  });

  // TC_U1.5_09
  it('TC_U1.5_09_changePassword_afterSuccess_shouldPreserveSessionAndSidebarUser', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: null },
    }).as('changePassSession');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.wait('@changePassSession');
    cy.url().should('include', '/profile');
    cy.get('.profile-summary strong').should('contain.text', initialUser.fullName);
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem('expense-management-token')).to.equal('mock-jwt-token-12345');
    });
  });

  // TC_U1.5_10
  it('TC_U1.5_10_changePassword_withComplexSpecialChars_shouldSubmitExactPayload', () => {
    const complexPass = 'P@ssw0rd!#$%^&*2026';
    cy.intercept('POST', '**/api/v1/users/me/change-password', (req) => {
      expect(req.body.newPassword).to.equal(complexPass);
      expect(req.body.confirmPassword).to.equal(complexPass);
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: null } });
    }).as('changePassComplex');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type(complexPass);
    cy.get('#profile-confirm-password').type(complexPass);
    cy.get('button.profile-save').click();

    cy.wait('@changePassComplex');
    cy.get('.profile-success').should('be.visible');
  });

  // TC_U1.5_11
  it('TC_U1.5_11_changePassword_withSpacesInsidePassword_shouldNotTrimPassword', () => {
    const passWithSpaces = 'My Pass 1234';
    cy.intercept('POST', '**/api/v1/users/me/change-password', (req) => {
      expect(req.body.newPassword).to.equal(passWithSpaces);
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: null } });
    }).as('changePassSpaces');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type(passWithSpaces);
    cy.get('#profile-confirm-password').type(passWithSpaces);
    cy.get('button.profile-save').click();

    cy.wait('@changePassSpaces');
    cy.get('.profile-success').should('be.visible');
  });

  // =========================================================
  // NHÓM 3: KIỂM TRA TRƯỜNG BẮT BUỘC NHẬP (REQUIRED)
  // =========================================================

  // TC_U1.5_12
  it('TC_U1.5_12_changePassword_withAllFieldsEmpty_shouldShowAllRequiredErrors', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('button.profile-save').click();

    cy.contains('Vui lòng nhập mật khẩu hiện tại.').should('be.visible');
    cy.contains('Vui lòng nhập mật khẩu mới.').should('be.visible');
    cy.contains('Vui lòng xác nhận mật khẩu mới.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_13
  it('TC_U1.5_13_changePassword_withEmptyCurrentPassword_shouldShowRequiredError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.contains('Vui lòng nhập mật khẩu hiện tại.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_14
  it('TC_U1.5_14_changePassword_withEmptyNewPassword_shouldShowRequiredError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.contains('Vui lòng nhập mật khẩu mới.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_15
  it('TC_U1.5_15_changePassword_withEmptyConfirmPassword_shouldShowRequiredError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.contains('Vui lòng xác nhận mật khẩu mới.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // =========================================================
  // NHÓM 4: PHÂN TÍCH GIÁ TRỊ BIÊN & ĐỘ DÀI MẬT KHẨU
  // =========================================================

  // TC_U1.5_16
  it('TC_U1.5_16_changePassword_withNewPassword1Char_shouldShowMinLengthError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('a');
    cy.get('#profile-confirm-password').type('a');
    cy.get('button.profile-save').click();

    cy.contains('Mật khẩu mới phải có ít nhất 8 ký tự.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_17
  it('TC_U1.5_17_changePassword_withNewPassword7Chars_shouldShowMinLengthError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('Abc@123');
    cy.get('#profile-confirm-password').type('Abc@123');
    cy.get('button.profile-save').click();

    cy.contains('Mật khẩu mới phải có ít nhất 8 ký tự.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_18
  it('TC_U1.5_18_changePassword_withNewPasswordExactly8Chars_shouldSucceed', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', (req) => {
      expect(req.body.newPassword).to.have.length(8);
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: null } });
    }).as('changePass8');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('Abcd@123');
    cy.get('#profile-confirm-password').type('Abcd@123');
    cy.get('button.profile-save').click();

    cy.wait('@changePass8');
    cy.get('.profile-success').should('be.visible');
  });

  // TC_U1.5_19
  it('TC_U1.5_19_changePassword_withNewPasswordExactly72Chars_shouldSucceed', () => {
    const pass72 = 'A'.repeat(72);
    cy.intercept('POST', '**/api/v1/users/me/change-password', (req) => {
      expect(req.body.newPassword).to.have.length(72);
      req.reply({ statusCode: 200, body: { code: 200, message: 'OK', data: null } });
    }).as('changePass72');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type(pass72);
    cy.get('#profile-confirm-password').type(pass72);
    cy.get('button.profile-save').click();

    cy.wait('@changePass72');
    cy.get('.profile-success').should('be.visible');
  });

  // TC_U1.5_20
  it('TC_U1.5_20_changePassword_withNewPassword73Chars_shouldShowBackendMaxLengthError', () => {
    const pass73 = 'A'.repeat(73);
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 400,
      body: { code: 400, message: 'Mật khẩu mới phải từ 8 đến 72 ký tự', data: null },
    }).as('changePass73');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type(pass73);
    cy.get('#profile-confirm-password').type(pass73);
    cy.get('button.profile-save').click();

    cy.wait('@changePass73');
    cy.get('[role="alert"]')
      .should('be.visible')
      .and('contain.text', 'Mật khẩu mới phải từ 8 đến 72 ký tự');
  });

  // TC_U1.5_21
  it('TC_U1.5_21_changePassword_shortAndSameAsCurrent_shouldPrioritizeMinLengthError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('123456');
    cy.get('#profile-new-password').type('123456');
    cy.get('#profile-confirm-password').type('123456');
    cy.get('button.profile-save').click();

    cy.contains('Mật khẩu mới phải có ít nhất 8 ký tự.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_22
  it('TC_U1.5_22_changePassword_withWhitespaceOnlyPassword_shouldShowBackendBlankError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 400,
      body: { code: 400, message: 'Mật khẩu mới không được để trống', data: null },
    }).as('changePassWhitespace');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('        ');
    cy.get('#profile-confirm-password').type('        ');
    cy.get('button.profile-save').click();

    cy.wait('@changePassWhitespace');
    cy.get('[role="alert"]')
      .should('be.visible')
      .and('contain.text', 'Mật khẩu mới không được để trống');
  });

  // =========================================================
  // NHÓM 5: QUY TẮC KHỚP MẬT KHẨU & TRÙNG MẬT KHẨU CŨ
  // =========================================================

  // TC_U1.5_23
  it('TC_U1.5_23_changePassword_whenNewPasswordSameAsCurrent_shouldShowSamePasswordError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('SamePass@123');
    cy.get('#profile-new-password').type('SamePass@123');
    cy.get('#profile-confirm-password').type('SamePass@123');
    cy.get('button.profile-save').click();

    cy.contains('Mật khẩu mới không được trùng mật khẩu hiện tại.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_24
  it('TC_U1.5_24_changePassword_caseDifferentFromCurrent_shouldBeAllowed', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: null },
    }).as('changePassCaseDiff');

    cy.get('#profile-current-password').type('Test@1234');
    cy.get('#profile-new-password').type('test@1234');
    cy.get('#profile-confirm-password').type('test@1234');
    cy.get('button.profile-save').click();

    cy.wait('@changePassCaseDiff');
    cy.get('.profile-success').should('be.visible');
  });

  // TC_U1.5_25
  it('TC_U1.5_25_changePassword_whenConfirmPasswordMismatch_shouldShowMismatchError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('Different@123');
    cy.get('button.profile-save').click();

    cy.contains('Mật khẩu xác nhận không khớp.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_26
  it('TC_U1.5_26_changePassword_whenConfirmPasswordCaseMismatch_shouldShowMismatchError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('newpass@123');
    cy.get('button.profile-save').click();

    cy.contains('Mật khẩu xác nhận không khớp.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // TC_U1.5_27
  it('TC_U1.5_27_changePassword_whenConfirmPasswordHasTrailingSpace_shouldShowMismatchError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password').as('changePassApi');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123 ');
    cy.get('button.profile-save').click();

    cy.contains('Mật khẩu xác nhận không khớp.').should('be.visible');
    cy.get('@changePassApi.all').should('have.length', 0);
  });

  // =========================================================
  // NHÓM 6: ACCESSIBILITY (ARIA-INVALID) & TƯƠNG TÁC SỬA LỖI ĐỘNG
  // =========================================================

  // TC_U1.5_28
  it('TC_U1.5_28_changePassword_invalidFieldsShouldSetAriaInvalidTrue', () => {
    cy.get('button.profile-save').click();

    cy.get('#profile-current-password').should('have.attr', 'aria-invalid', 'true');
    cy.get('#profile-new-password').should('have.attr', 'aria-invalid', 'true');
    cy.get('#profile-confirm-password').should('have.attr', 'aria-invalid', 'true');
  });

  // TC_U1.5_29
  it('TC_U1.5_29_changePassword_fixMismatchErrorDynamically_shouldClearErrorAndSubmit', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 200,
      body: { code: 200, message: 'OK', data: null },
    }).as('changePassFixed');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('WrongConfirm');
    cy.get('button.profile-save').click();
    cy.contains('Mật khẩu xác nhận không khớp.').should('be.visible');

    cy.get('#profile-confirm-password').clear().type('NewPass@123');
    cy.contains('Mật khẩu xác nhận không khớp.').should('not.exist');
    cy.get('button.profile-save').click();

    cy.wait('@changePassFixed');
    cy.get('.profile-success').should('be.visible');
  });

  // TC_U1.5_30
  it('TC_U1.5_30_changePassword_retrySuccessAfterServerError_shouldHideOldErrorAlert', () => {
    let attempt = 0;
    cy.intercept('POST', '**/api/v1/users/me/change-password', (req) => {
      attempt++;
      if (attempt === 1) {
        req.reply({
          statusCode: 400,
          body: { code: 400, message: 'Mật khẩu hiện tại không chính xác', data: null },
        });
      } else {
        req.reply({
          statusCode: 200,
          body: { code: 200, message: 'OK', data: null },
        });
      }
    }).as('changePassRetry');

    cy.get('#profile-current-password').type('WrongOld@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();
    cy.wait('@changePassRetry');
    cy.get('[role="alert"]').should('be.visible');

    cy.get('#profile-current-password').clear().type('CorrectOld@123');
    cy.get('button.profile-save').click();
    cy.wait('@changePassRetry');

    cy.get('[role="alert"]').should('not.exist');
    cy.get('.profile-success').should('be.visible').and('contain.text', 'Đổi mật khẩu thành công.');
  });

  // =========================================================
  // NHÓM 7: XỬ LÝ LỖI TỪ BACKEND & BẢO MẬT PHIÊN
  // =========================================================

  // TC_U1.5_31
  it('TC_U1.5_31_changePassword_withWrongCurrentPassword_shouldShowErrorAndKeepInputs', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 400,
      body: { code: 400, message: 'Mật khẩu hiện tại không chính xác', data: null },
    }).as('changePassWrongCurrent');

    cy.get('#profile-current-password').type('WrongOld@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.wait('@changePassWrongCurrent');
    cy.get('[role="alert"]')
      .should('be.visible')
      .and('contain.text', 'Mật khẩu hiện tại không chính xác');
    cy.get('#profile-new-password').should('have.value', 'NewPass@123');
  });

  // TC_U1.5_32
  it('TC_U1.5_32_changePassword_forGoogleAccountWithoutPassword_shouldShowServerError', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 400,
      body: {
        code: 400,
        message: 'Tài khoản đăng nhập bằng Google chưa thiết lập mật khẩu',
        data: null,
      },
    }).as('changePassGoogleUser');

    cy.get('#profile-current-password').type('AnyPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.wait('@changePassGoogleUser');
    cy.get('[role="alert"]')
      .should('be.visible')
      .and('contain.text', 'Tài khoản đăng nhập bằng Google chưa thiết lập mật khẩu');
  });

  // TC_U1.5_33
  it('TC_U1.5_33_changePassword_whenTokenExpired401_shouldLogoutAndRedirectToLogin', () => {
    cy.intercept('POST', '**/api/v1/users/me/change-password', {
      statusCode: 401,
      body: { code: 401, message: 'Unauthorized', data: null },
    }).as('changePass401');

    cy.get('#profile-current-password').type('OldPass@123');
    cy.get('#profile-new-password').type('NewPass@123');
    cy.get('#profile-confirm-password').type('NewPass@123');
    cy.get('button.profile-save').click();

    cy.wait('@changePass401');
    cy.url().should('include', '/login');
    cy.window().then((win) => {
      expect(win.sessionStorage.getItem('expense-management-token')).to.be.null;
    });
  });
});

package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.WalletDepositRequest;
import com.expensemanagement.backend.DTO.request.WalletTransferRequest;
import com.expensemanagement.backend.DTO.response.TransactionResponse;
import com.expensemanagement.backend.DTO.response.WalletTransferResponse;
import com.expensemanagement.backend.entity.Category;
import com.expensemanagement.backend.entity.Transaction;
import com.expensemanagement.backend.entity.Wallet;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.repository.CategoryRepository;
import com.expensemanagement.backend.repository.TransactionRepository;
import com.expensemanagement.backend.repository.WalletRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Service
public class TransactionService {

    public static final BigDecimal MAX_BALANCE = new BigDecimal("9999999999999.99");
    public static final String TYPE_INCOME = "INCOME";
    public static final String TYPE_EXPENSE = "EXPENSE";
    public static final String TYPE_TRANSFER = "TRANSFER";
    public static final String DEFAULT_DEPOSIT_CATEGORY_NAME = "Nạp tiền";

    private final TransactionRepository transactionRepository;
    private final WalletRepository walletRepository;
    private final CategoryRepository categoryRepository;

    public TransactionService(
            TransactionRepository transactionRepository,
            WalletRepository walletRepository,
            CategoryRepository categoryRepository
    ) {
        this.transactionRepository = transactionRepository;
        this.walletRepository = walletRepository;
        this.categoryRepository = categoryRepository;
    }

    /**
     * [CNTT46-57] Thực hiện chuyển tiền nội bộ giữa hai ví đang hoạt động của cùng người dùng.
     */
    @Transactional(rollbackFor = Exception.class)
    public WalletTransferResponse transferBetweenWallets(Long userId, WalletTransferRequest request) {
        requireAuthenticatedUser(userId);

        if (request == null || request.getSourceWalletId() == null || request.getDestinationWalletId() == null) {
            throw new IllegalArgumentException("Ví nguồn và ví đích không được để trống");
        }
        if (request.getSourceWalletId().equals(request.getDestinationWalletId())) {
            throw new IllegalArgumentException("Không thể chuyển tiền sang cùng một ví");
        }

        BigDecimal amount = validatePositiveAmount(request.getAmount(), "Số tiền chuyển phải lớn hơn 0");

        Wallet sourceWallet = getOwnedActiveWallet(userId, request.getSourceWalletId(), "Ví nguồn");
        Wallet destinationWallet = getOwnedActiveWallet(userId, request.getDestinationWalletId(), "Ví đích");

        if (sourceWallet.getBalance().compareTo(amount) < 0) {
            throw new IllegalArgumentException("Số dư ví nguồn không đủ để thực hiện giao dịch");
        }

        BigDecimal newDestinationBalance = destinationWallet.getBalance().add(amount);
        if (newDestinationBalance.compareTo(MAX_BALANCE) > 0) {
            throw new IllegalArgumentException("Số dư ví đích sau khi nhận không được vượt quá 9.999.999.999.999 đ");
        }

        sourceWallet.setBalance(sourceWallet.getBalance().subtract(amount));
        destinationWallet.setBalance(newDestinationBalance);

        Wallet savedSource = walletRepository.save(sourceWallet);
        Wallet savedDestination = walletRepository.save(destinationWallet);

        LocalDateTime transactionDate = request.getTransactionDate() != null
                ? request.getTransactionDate()
                : LocalDateTime.now();

        Transaction transaction = Transaction.builder()
                .walletId(savedSource.getWalletId())
                .destinationWalletId(savedDestination.getWalletId())
                .categoryId(null)
                .transactionType(TYPE_TRANSFER)
                .amount(amount)
                .transactionDate(transactionDate)
                .note(normalizeNote(request.getNote(), "Chuyển tiền giữa các ví"))
                .build();

        Transaction savedTransaction = transactionRepository.save(transaction);

        TransactionResponse txResponse = mapToTransactionResponse(
                savedTransaction,
                savedSource.getWalletName(),
                savedDestination.getWalletName(),
                null
        );

        return WalletTransferResponse.builder()
                .transaction(txResponse)
                .sourceWalletId(savedSource.getWalletId())
                .sourceWalletName(savedSource.getWalletName())
                .sourceWalletBalance(savedSource.getBalance())
                .destinationWalletId(savedDestination.getWalletId())
                .destinationWalletName(savedDestination.getWalletName())
                .destinationWalletBalance(savedDestination.getBalance())
                .build();
    }

    /**
     * [CNTT46-58] Nạp thêm tiền vào ví đang hoạt động của người dùng hiện tại.
     */
    @Transactional(rollbackFor = Exception.class)
    public TransactionResponse depositToWallet(Long userId, WalletDepositRequest request) {
        requireAuthenticatedUser(userId);

        if (request == null || request.getWalletId() == null) {
            throw new IllegalArgumentException("Ví nhận tiền không được để trống");
        }

        BigDecimal amount = validatePositiveAmount(request.getAmount(), "Số tiền nạp phải lớn hơn 0");
        Wallet wallet = getOwnedActiveWallet(userId, request.getWalletId(), "Ví nhận tiền");

        Category category = resolveDepositCategory(userId, request.getCategoryId());

        BigDecimal newBalance = wallet.getBalance().add(amount);
        if (newBalance.compareTo(MAX_BALANCE) > 0) {
            throw new IllegalArgumentException("Số dư ví sau khi nạp không được vượt quá 9.999.999.999.999 đ");
        }

        wallet.setBalance(newBalance);
        Wallet savedWallet = walletRepository.save(wallet);

        LocalDateTime transactionDate = request.getTransactionDate() != null
                ? request.getTransactionDate()
                : LocalDateTime.now();

        Transaction transaction = Transaction.builder()
                .walletId(savedWallet.getWalletId())
                .destinationWalletId(null)
                .categoryId(category.getCategoryId())
                .transactionType(TYPE_INCOME)
                .amount(amount)
                .transactionDate(transactionDate)
                .note(normalizeNote(request.getNote(), "Nạp tiền vào ví"))
                .build();

        Transaction savedTransaction = transactionRepository.save(transaction);
        return mapToTransactionResponse(savedTransaction, savedWallet.getWalletName(), null, category.getCategoryName());
    }

    protected Category resolveDepositCategory(Long userId, Long categoryId) {
        if (categoryId != null) {
            return getValidCategoryForTransaction(userId, categoryId, TYPE_INCOME);
        }

        return categoryRepository
                .findFirstByUserIdIsNullAndCategoryNameIgnoreCaseAndCategoryTypeAndIsActiveTrue(
                        DEFAULT_DEPOSIT_CATEGORY_NAME,
                        TYPE_INCOME
                )
                .orElseGet(() -> categoryRepository.save(Category.builder()
                        .userId(null)
                        .categoryName(DEFAULT_DEPOSIT_CATEGORY_NAME)
                        .categoryType(TYPE_INCOME)
                        .isActive(true)
                        .build()));
    }

    protected Category getValidCategoryForTransaction(Long userId, Long categoryId, String expectedType) {
        Category category = categoryRepository.findByCategoryIdAndIsActiveTrue(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Danh mục không tồn tại hoặc đã ngừng sử dụng"));

        if (category.getUserId() != null && !userId.equals(category.getUserId())) {
            throw new UnauthorizedException("Bạn không có quyền sử dụng danh mục này");
        }

        if (!expectedType.equalsIgnoreCase(category.getCategoryType())) {
            throw new IllegalArgumentException("Loại danh mục không phù hợp với loại giao dịch " + expectedType);
        }

        return category;
    }

    protected void requireAuthenticatedUser(Long userId) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để thực hiện chức năng này");
        }
    }

    protected BigDecimal validatePositiveAmount(BigDecimal amount, String message) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException(message);
        }
        if (amount.compareTo(MAX_BALANCE) > 0) {
            throw new IllegalArgumentException("Số tiền giao dịch không được vượt quá 9.999.999.999.999 đ");
        }
        return amount;
    }

    protected Wallet getOwnedActiveWallet(Long userId, Long walletId, String walletLabel) {
        Wallet wallet = walletRepository.findById(walletId)
                .orElseThrow(() -> new ResourceNotFoundException(walletLabel + " không tồn tại"));

        if (!userId.equals(wallet.getUserId())) {
            throw new UnauthorizedException("Bạn không có quyền thao tác trên " + walletLabel.toLowerCase());
        }

        if (!Boolean.TRUE.equals(wallet.getIsActive())) {
            throw new IllegalArgumentException(walletLabel + " đã ngừng hoạt động, không thể thực hiện giao dịch");
        }

        return wallet;
    }

    protected String normalizeNote(String rawNote, String defaultNote) {
        if (rawNote == null || rawNote.isBlank()) {
            return defaultNote;
        }
        String trimmed = rawNote.trim();
        if (trimmed.length() > 500) {
            throw new IllegalArgumentException("Ghi chú tối đa 500 ký tự");
        }
        return trimmed;
    }

    protected TransactionResponse mapToTransactionResponse(
            Transaction transaction,
            String walletName,
            String destinationWalletName,
            String categoryName
    ) {
        return TransactionResponse.builder()
                .transactionId(transaction.getTransactionId())
                .walletId(transaction.getWalletId())
                .walletName(walletName)
                .destinationWalletId(transaction.getDestinationWalletId())
                .destinationWalletName(destinationWalletName)
                .categoryId(transaction.getCategoryId())
                .categoryName(categoryName)
                .transactionType(transaction.getTransactionType())
                .amount(transaction.getAmount())
                .transactionDate(transaction.getTransactionDate())
                .note(transaction.getNote())
                .createdAt(transaction.getCreatedAt())
                .updatedAt(transaction.getUpdatedAt())
                .build();
    }
}

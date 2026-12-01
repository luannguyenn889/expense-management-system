package com.expensemanagement.backend.service;

import com.expensemanagement.backend.DTO.request.WalletCreateRequest;
import com.expensemanagement.backend.DTO.request.WalletUpdateRequest;
import com.expensemanagement.backend.DTO.response.WalletResponse;
import com.expensemanagement.backend.entity.Wallet;
import com.expensemanagement.backend.exception.DuplicateResourceException;
import com.expensemanagement.backend.exception.ResourceNotFoundException;
import com.expensemanagement.backend.exception.UnauthorizedException;
import com.expensemanagement.backend.repository.WalletRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class WalletService {

    private final WalletRepository walletRepository;

    public WalletService(WalletRepository walletRepository) {
        this.walletRepository = walletRepository;
    }

    @Transactional
    public WalletResponse createWallet(Long userId, WalletCreateRequest request) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để thực hiện chức năng này");
        }

        BigDecimal initialBalance = (request.getBalance() != null) ? request.getBalance() : BigDecimal.ZERO;
        if (initialBalance.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Số dư không được âm");
        }
        BigDecimal maxBalance = new BigDecimal("9999999999999.99");
        if (initialBalance.compareTo(maxBalance) > 0) {
            throw new IllegalArgumentException("Số dư ban đầu không được vượt quá 9.999.999.999.999 đ");
        }

        String trimmedName = request.getWalletName().trim();
        String normalizedType = (request.getWalletType() != null && !request.getWalletType().isBlank())
                ? request.getWalletType().trim().toUpperCase()
                : "CASH";

        if (walletRepository.existsByUserIdAndWalletNameIgnoreCaseAndWalletType(userId, trimmedName, normalizedType)) {
            throw new DuplicateResourceException("Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn");
        }

        Wallet wallet = Wallet.builder()
                .userId(userId)
                .walletName(trimmedName)
                .walletType(normalizedType)
                .balance(initialBalance)
                .isActive(true)
                .build();

        Wallet savedWallet = walletRepository.save(wallet);
        return mapToWalletResponse(savedWallet);
    }

    /** Lấy tất cả ví của người dùng hiện tại, ví mới nhất lên đầu. */
    public List<WalletResponse> getWalletsByUser(Long userId) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để thực hiện chức năng này");
        }
        return walletRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(this::mapToWalletResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public WalletResponse updateWallet(Long userId, Long walletId, WalletUpdateRequest request) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để thực hiện chức năng này");
        }

        Wallet wallet = getWalletForUser(userId, walletId);

        String walletName = request.getWalletName().trim();
        String walletType = request.getWalletType() == null
                ? wallet.getWalletType()
                : request.getWalletType().trim().toUpperCase();
        if (walletRepository.existsByUserIdAndWalletNameIgnoreCaseAndWalletTypeAndWalletIdNot(
                userId, walletName, walletType, walletId)) {
            throw new DuplicateResourceException("Ví có cùng tên và loại đã tồn tại trong tài khoản của bạn");
        }

        wallet.setWalletName(walletName);
        wallet.setWalletType(walletType);
        return mapToWalletResponse(walletRepository.save(wallet));
    }

    @Transactional
    public WalletResponse updateWalletStatus(Long userId, Long walletId, boolean isActive) {
        if (userId == null) {
            throw new UnauthorizedException("Vui lòng đăng nhập để thực hiện chức năng này");
        }

        Wallet wallet = getWalletForUser(userId, walletId);
        wallet.setIsActive(isActive);
        return mapToWalletResponse(walletRepository.save(wallet));
    }

    private Wallet getWalletForUser(Long userId, Long walletId) {
        return walletRepository.findByWalletIdAndUserId(walletId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy ví với ID: " + walletId));
    }

    private WalletResponse mapToWalletResponse(Wallet wallet) {
        return WalletResponse.builder()
                .walletId(wallet.getWalletId())
                .userId(wallet.getUserId())
                .walletName(wallet.getWalletName())
                .walletType(wallet.getWalletType())
                .balance(wallet.getBalance())
                .isActive(wallet.getIsActive())
                .createdAt(wallet.getCreatedAt())
                .updatedAt(wallet.getUpdatedAt())
                .build();
    }
}

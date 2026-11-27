package com.metis.backend.service;

import com.metis.backend.dto.PasswordChangeRequest;
import com.metis.backend.dto.ProfileUpdateRequest;
import com.metis.backend.dto.UserResponse;
import com.metis.backend.entity.AppUser;
import com.metis.backend.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProfileService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public ProfileService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(Authentication authentication) {
        AppUser user = getAuthenticatedUser(authentication);
        return mapToResponse(user);
    }

    @Transactional
    public UserResponse updateProfile(
            Authentication authentication,
            ProfileUpdateRequest request
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        user.setFullName(request.fullName().trim());

        AppUser savedUser = userRepository.save(user);

        return mapToResponse(savedUser);
    }

    @Transactional
    public void changePassword(
            Authentication authentication,
            PasswordChangeRequest request
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        if (!passwordEncoder.matches(
                request.currentPassword(),
                user.getPassword()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Current password is incorrect"
            );
        }

        if (passwordEncoder.matches(
                request.newPassword(),
                user.getPassword()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "New password must be different from the current password"
            );
        }

        user.setPassword(passwordEncoder.encode(request.newPassword()));

        userRepository.save(user);
    }

    private AppUser getAuthenticatedUser(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || authentication.getName() == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        return userRepository.findByEmail(
                authentication.getName()
        ).orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Authenticated user not found"
        ));
    }

    private UserResponse mapToResponse(AppUser user) {
        return new UserResponse(
                user.getId(),
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getCreatedAt()
        );
    }
}
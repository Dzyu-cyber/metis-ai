package com.metis.backend.service;

import com.metis.backend.dto.AddressRequest;
import com.metis.backend.dto.AddressResponse;
import com.metis.backend.entity.Address;
import com.metis.backend.entity.AppUser;
import com.metis.backend.exception.ResourceNotFoundException;
import com.metis.backend.repository.AddressRepository;
import com.metis.backend.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class AddressService {

    private final AddressRepository addressRepository;
    private final UserRepository userRepository;

    public AddressService(
            AddressRepository addressRepository,
            UserRepository userRepository
    ) {
        this.addressRepository = addressRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public List<AddressResponse> getAddresses(Authentication authentication) {
        AppUser user = getAuthenticatedUser(authentication);

        return addressRepository
                .findAllByUser_IdOrderByDefaultAddressDescCreatedAtDesc(
                        user.getId()
                )
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional
    public AddressResponse addAddress(
            Authentication authentication,
            AddressRequest request
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        boolean isFirstAddress = !addressRepository.existsByUser_Id(
                user.getId()
        );

        boolean shouldBeDefault = request.defaultAddress() || isFirstAddress;

        if (shouldBeDefault) {
            clearDefaultAddress(user.getId());
        }

        Address address = new Address();

        address.setUser(user);
        applyRequest(address, request);
        address.setDefaultAddress(shouldBeDefault);

        return mapToResponse(addressRepository.save(address));
    }

    @Transactional
    public AddressResponse updateAddress(
            Authentication authentication,
            Long addressId,
            AddressRequest request
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        Address address = getOwnedAddress(addressId, user.getId());

        if (request.defaultAddress()) {
            clearDefaultAddress(user.getId());
            address.setDefaultAddress(true);
        }

        applyRequest(address, request);

        return mapToResponse(addressRepository.save(address));
    }

    @Transactional
    public void deleteAddress(
            Authentication authentication,
            Long addressId
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        Address address = getOwnedAddress(addressId, user.getId());

        boolean wasDefault = address.isDefaultAddress();

        addressRepository.delete(address);

        if (wasDefault) {
            addressRepository
                    .findFirstByUser_IdOrderByCreatedAtDesc(user.getId())
                    .ifPresent(nextAddress -> {
                        clearDefaultAddress(user.getId());
                        nextAddress.setDefaultAddress(true);
                        addressRepository.save(nextAddress);
                    });
        }
    }

    @Transactional
    public AddressResponse setDefaultAddress(
            Authentication authentication,
            Long addressId
    ) {
        AppUser user = getAuthenticatedUser(authentication);

        Address address = getOwnedAddress(addressId, user.getId());

        clearDefaultAddress(user.getId());

        address.setDefaultAddress(true);

        return mapToResponse(addressRepository.save(address));
    }

    private void clearDefaultAddress(Long userId) {
        List<Address> addresses = addressRepository.findAllByUser_Id(userId);

        for (Address address : addresses) {
            address.setDefaultAddress(false);
        }

        addressRepository.saveAll(addresses);
    }

    private Address getOwnedAddress(Long addressId, Long userId) {
        return addressRepository.findByIdAndUser_Id(addressId, userId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Address not found"
                ));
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

    private void applyRequest(Address address, AddressRequest request) {
        address.setFullName(request.fullName().trim());
        address.setPhoneNumber(request.phoneNumber().trim());
        address.setAddressLine1(request.addressLine1().trim());

        address.setAddressLine2(
                request.addressLine2() == null
                        || request.addressLine2().isBlank()
                        ? null
                        : request.addressLine2().trim()
        );

        address.setCity(request.city().trim());
        address.setState(request.state().trim());
        address.setPostalCode(request.postalCode().trim());
        address.setCountry(request.country().trim());
    }

    private AddressResponse mapToResponse(Address address) {
        return new AddressResponse(
                address.getId(),
                address.getFullName(),
                address.getPhoneNumber(),
                address.getAddressLine1(),
                address.getAddressLine2(),
                address.getCity(),
                address.getState(),
                address.getPostalCode(),
                address.getCountry(),
                address.isDefaultAddress(),
                address.getCreatedAt()
        );
    }
}
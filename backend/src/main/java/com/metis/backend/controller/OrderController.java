package com.metis.backend.controller;

import com.metis.backend.dto.CheckoutRequest;
import com.metis.backend.dto.OrderResponse;
import com.metis.backend.dto.OrderStatusUpdateRequest;
import com.metis.backend.service.OrderService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    // CUSTOMER: CHECKOUT

    @PostMapping("/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderResponse checkout(
            @Valid @RequestBody CheckoutRequest request,
            Authentication authentication
    ) {
        return orderService.checkout(request, authentication);
    }

    // CUSTOMER: VIEW ORDER HISTORY

    @GetMapping
    public List<OrderResponse> getMyOrders(
            Authentication authentication
    ) {
        return orderService.getMyOrders(authentication);
    }

    // CUSTOMER: VIEW INDIVIDUAL ORDER

    @GetMapping("/{orderNumber}")
    public OrderResponse getMyOrder(
            @PathVariable String orderNumber,
            Authentication authentication
    ) {
        return orderService.getMyOrder(orderNumber, authentication);
    }

    // ADMIN: VIEW ALL ORDERS

    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public List<OrderResponse> getAllOrders() {
        return orderService.getAllOrders();
    }

    // ADMIN: UPDATE ORDER STATUS

    @PatchMapping("/admin/{orderNumber}/status")
    @PreAuthorize("hasRole('ADMIN')")
    public OrderResponse updateOrderStatus(
            @PathVariable String orderNumber,
            @Valid @RequestBody OrderStatusUpdateRequest request
    ) {
        return orderService.updateOrderStatus(
                orderNumber,
                request.status()
        );
    }
}

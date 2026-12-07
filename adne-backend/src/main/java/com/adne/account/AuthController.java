package com.adne.account;

import com.adne.security.TokenService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
class AuthController {
    private final AccountService accounts;

    AuthController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    TokenService.Session register(@Valid @RequestBody AccountRequests.Register request) {
        return accounts.register(request);
    }

    @PostMapping("/login")
    TokenService.Session login(@Valid @RequestBody AccountRequests.Login request) {
        return accounts.login(request);
    }
}

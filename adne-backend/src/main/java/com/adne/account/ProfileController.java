package com.adne.account;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/profile")
class ProfileController {
    private final AccountService accounts;

    ProfileController(AccountService accounts) {
        this.accounts = accounts;
    }

    @GetMapping
    Profile profile(@AuthenticationPrincipal Jwt jwt) {
        return accounts.profile(jwt.getSubject());
    }

    @PutMapping
    Profile update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AccountRequests.ProfileUpdate request) {
        return accounts.update(jwt.getSubject(), request);
    }

    @PostMapping("/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reset(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AccountRequests.Reset request) {
        accounts.reset(jwt.getSubject(), request);
    }
}

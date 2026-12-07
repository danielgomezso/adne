package com.adne.account;

import java.math.BigDecimal;

public record Profile(String id, String fullName, String studentNumber, String email, String nationalId,
                      BigDecimal defaultPassingGrade, boolean demo) {}

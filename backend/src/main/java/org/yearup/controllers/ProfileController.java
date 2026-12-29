package org.yearup.controllers;

import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.yearup.models.Profile;
import org.yearup.service.ProfileService;
import org.yearup.service.UserService;

import java.security.Principal;

@RestController
@RequestMapping("profile")
@CrossOrigin
@PreAuthorize("isAuthenticated()") // every profile action needs a logged-in user
public class ProfileController
{

    private final ProfileService profileService;
    private final UserService userService;

    public ProfileController(ProfileService profileService, UserService userService)
    {
        this.profileService = profileService;
        this.userService = userService;
    }

    // no id in the url: you can only see your own profile
    @GetMapping("")
    public Profile getProfile(Principal principal)
    {
        int userId = userService.getIdByUsername(principal.getName());

        return profileService.getByUserId(userId);
    }

    // no id in the url: you can only edit your own profile
    @PutMapping("")
    public Profile updateProfile(@Valid @RequestBody Profile profile, Principal principal)
    {
        int userId = userService.getIdByUsername(principal.getName());

        return profileService.updateProfileByUserId(userId, profile);
    }

}

package org.yearup.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.yearup.models.Profile;
import org.yearup.repository.ProfileRepository;

@Service
public class ProfileService
{
    private final ProfileRepository profileRepository;

    public ProfileService(ProfileRepository profileRepository)
    {
        this.profileRepository = profileRepository;
    }

    public Profile create(Profile profile)
    {
        return profileRepository.save(profile);
    }

    public Profile getByUserId(int userId)
    {
        // rare: the account exists, but its profile was never saved
        return profileRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    public Profile updateProfileByUserId(int userId, Profile profile)
    {
        // a new profile can be blank, but a saved one needs a name
        if (profile.getFirstName() == null || profile.getFirstName().isBlank()
                || profile.getLastName() == null || profile.getLastName().isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "First and last name are required.");

        Profile existing = getByUserId(userId);

        // userId is not copied, so nobody can change whose profile it is
        existing.setFirstName(profile.getFirstName());
        existing.setLastName(profile.getLastName());
        existing.setPhone(profile.getPhone());
        existing.setEmail(profile.getEmail());
        existing.setAddress(profile.getAddress());
        existing.setCity(profile.getCity());
        existing.setState(profile.getState());
        existing.setZip(profile.getZip());

        return profileRepository.save(existing);
    }
}

const profileCategories = { ST: 'Scheduled Tribe (ST)', Other: 'Not ST' }

export function profileAnswers(profile) {
  return {
    ...profile,
    socialCategory: profileCategories[profile.socialCategory],
    region: profile.state,
    postMatricConfirmed: profile.postMatricConfirmed === true ? true : undefined,
  }
}

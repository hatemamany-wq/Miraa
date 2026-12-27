// Only children's works require pre-publication approval.
export function publicationFields(type){return type==='children'?{moderationStatus:'pending'}:{moderationStatus:'published',ageRating:'general'};}

# Room selection and search discovery

This release improves existing pages instead of creating additional competing URLs.

- Twenty-one home, airport and Forum pages now expose the reviewed beds, guest capacities, room-specific views and family-suite stair access, with direct links to the matching room details. The component reuses `data/hotel-facts.json` and `data/room-details.json`; it has no client-side dependency.
- Homepage guide selections now reflect each edition's travel intent: Georgian shopping/parking/families, Russian shopping/views/parking, Azerbaijani families/prices/parking, Persian airport/direct booking/families, English families/airport/parking, Arabic families/views/prices and Turkish prices/families/parking. These are editorial priorities to evaluate, not claims about statistically proven demand in small samples.
- Room, airport and Forum pages link to three relevant guides instead of two. Existing guide URLs, content and publication dates remain intact.
- The German landing explains confirmed guest capacities and the suite's fifth-floor location, fourth-floor lift limit and final stairs.
- The sitemap advances modification dates only for changed pages. Site validation now accepts later valid dates instead of freezing all Georgian pages at the September 15 release date.

The public comparison included the Georgian Petra Hotel site, the German Accor hotel page and booking-platform pages. Useful patterns were clear room selection, bed configuration, availability and practical pre-booking answers. All hotel facts and text in this release come from Pelit Park's existing reviewed source data, not competitors.

Sources: https://www.petrahotel.com.tr/ka ; https://all.accor.com/hotel/B8D9/index.de.shtml ; https://www.booking.com/landmark/tr/forum-trabzon-shopping-centre.ru.html

Validation: existing full site/translation/room/guide/link/metadata/hreflang tests; generated component links and counts; repeat-build stability. Private search-account statistics belong in the separate owner report, not this repository. Search indexing requests are not confirmation of indexing or ranking.

"""WetterOnline's forecast maps of regions, with weather symbols and temperatures of cities."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode

from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util import dt as dt_util
from homeassistant.util.hass_dict import HassKey

from .const import DOMAIN

MAP_URL = "https://www.wetteronline.de/"
HEADERS = {
    "User-Agent": "HomeAssistant-WetterOnline/2.0 (+https://github.com/GLG9/home-assistant-wetteronline)"
}
# Region pages on wetteronline.de and the ids of their forecast maps, in the card's order.
REGIONS: dict[str, str] = {
    "deutschland": "DL",
    "baden-wuerttemberg": "BWB",
    "bayern": "BAY",
    "berlin-bundesland": "BER",
    "brandenburg-bundesland": "BRA",
    "bremen-bundesland": "BRE",
    "hamburg-bundesland": "HAM",
    "hessen": "HES",
    "mecklenburg-vorpommern": "MVP",
    "niedersachsen": "NIE",
    "nordrhein-westfalen": "NRW",
    "rheinland-pfalz": "RHP",
    "saarland": "SAA",
    "sachsen": "SAC",
    "sachsen-anhalt": "SAH",
    "schleswig-holstein": "SHS",
    "thueringen": "THU",
    "mitteleuropa": "0001",
    "europa": "euro",
    "oesterreich": "OS",
    "schweiz": "SW",
    "frankreich": "FR",
    "italien": "IY",
    "spanien": "SP",
    "griechenland": "GR",
    "kroatien": "RH",
    "tuerkei": "TU",
    "afrika": "afri",
    "asien": "asie",
    "nordamerika": "namk",
    "mittelamerika": "mamk",
    "suedamerika": "samk",
    "ozeanien": "aupa",
}
DEFAULT_REGION = "deutschland"
# Today and the next seven days.
MAP_DAYS = 8
MAP_MAX_AGE = timedelta(minutes=30)
MAX_CACHED_MAPS = 48
MAP_CACHE: HassKey[dict[str, tuple[datetime, bytes]]] = HassKey(f"{DOMAIN}_forecast_maps")


class ForecastMapUnavailable(Exception):
    """WetterOnline has no forecast map for the region, day, and time of day."""


def default_region(regions: tuple[str, ...]) -> str:
    """Return the narrowest region of a location that has a forecast map."""
    return next((region for region in reversed(regions) if region in REGIONS), DEFAULT_REGION)


def map_url(region: str, day: int, night: bool) -> str:
    """Return the URL of a forecast map; day counts from today, night follows the day."""
    # WetterOnline names a night after the day it leads to.
    date = dt_util.now().date() + timedelta(days=day + 1 if night else day)
    params = {
        "pid": "p_city_local",
        "sid": "Pictogram",
        "diagram": "true",
        "fcdatstr": f"{date:%Y%m%d}",
        "daytime": "night" if night else "day",
        "iid": REGIONS[region],
    }
    return f"{MAP_URL}?{urlencode(params)}"


async def async_get_map(hass: HomeAssistant, region: str, day: int, night: bool) -> bytes:
    """Return a forecast map as PNG, downloaded at most every half hour."""
    url = map_url(region, day, night)
    cache = hass.data.setdefault(MAP_CACHE, {})
    if (cached := cache.pop(url, None)) and cached[0] > datetime.now(UTC):
        cache[url] = cached
        return cached[1]
    async with async_get_clientsession(hass).get(url, headers=HEADERS) as response:
        # WetterOnline answers 400 for maps it does not have, e.g. a night already over.
        if response.status == 400 or "image/" not in response.content_type:
            raise ForecastMapUnavailable(url)
        response.raise_for_status()
        image = await response.read()
    cache[url] = (datetime.now(UTC) + MAP_MAX_AGE, image)
    while len(cache) > MAX_CACHED_MAPS:
        del cache[next(iter(cache))]
    return image

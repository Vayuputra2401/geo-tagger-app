# Security

Please report security problems privately through GitHub: open the repository's Security tab and choose "Report a vulnerability". Don't open a public issue for them.

Useful things to report include ways to make the app or element stamp a location or time that didn't come from the device, ways for a page or third party to read photos, positions or stored settings it shouldn't, and anything that leaks a Google Maps key beyond the browser it was pasted into.

## API keys

Never commit an API key. The app keeps a Google Maps key in the browser's local storage only. If you embed the element with your own key, restrict the key to your site's address and to the Maps Static, Maps JavaScript and Geocoding APIs, and set a quota, because any key used in a web page can be read by visitors. If a key was ever committed, delete or rotate it in Google Cloud: removing the file doesn't remove it from the history.

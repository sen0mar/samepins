// CloudFront Function: www.samepins.com and CloudFront's own address go to samepins.com for good,
// so the site has one address (cookies and search engines need that).
function handler(event) {
  const request = event.request;

  if (request.headers.host.value === 'samepins.com') return request;

  const location = `https://samepins.com${request.uri}${toQuery(request.querystring)}`;

  return {
    statusCode: 301,
    statusDescription: 'Moved Permanently',
    headers: { location: { value: location } },
  };
}

// CloudFront hands the query over already split, still encoded.
function toQuery(querystring) {
  const pairs = Object.keys(querystring).reduce((all, name) => {
    const field = querystring[name];
    const values = field.multiValue || [field];

    return all.concat(values.map((item) => `${name}=${item.value}`));
  }, []);

  return pairs.length > 0 ? `?${pairs.join('&')}` : '';
}

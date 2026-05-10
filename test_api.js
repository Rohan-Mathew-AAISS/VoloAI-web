async function test() {
  const flowUrl = "https://b0e42a708e67e52e90fb562df60c6a.45.environment.api.powerplatform.com:443/powerautomate/automations/direct/workflows/fcf5120b7bdf4ef5ac5d05fc877ce2d1/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=Q629GMOzfC8c3yyWnKnDjoGJ0Ziaed22QQyxT1V5uGg";
            
  const bcPayload = {
    Origin: "JFK",
    Destination: "LHR",
    DepartureDate: "2026-05-15",
    ReturnDate: "2026-05-20",
    Adults: 2
  };

  const paResponse = await fetch(flowUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(bcPayload) 
  });

  const responseText = await paResponse.text();
  console.log(responseText);
}
test();

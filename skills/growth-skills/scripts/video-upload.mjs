// Attach one local MP4 to an empty media slot. This never clicks Publish.
export async function stageVideo(app, input, inspect, selector, verifyAccount) {
  const { tabId, account, filePath } = input;
  if (Object.keys(input).some(k => !['tabId', 'account', 'filePath'].includes(k)) ||
      !['number', 'string'].includes(typeof tabId) || !/^[1-9]\d*$/.test(tabId) ||
      !Number.isSafeInteger(Number(tabId)) || typeof account !== 'string' || !account ||
      account !== account.trim() || typeof filePath !== 'string' ||
      !/^(?:\/|[a-z]:[\\/]).+\.mp4$/i.test(filePath) || /[\0\r\n]/.test(filePath)) {
    throw new Error('Expected tabId, exact account and an absolute MP4 filePath.');
  }
  const id = Number(tabId);
  if (verifyAccount && !await verifyAccount(app, account)) throw new Error('Check the signed-in account.');
  const { result } = await app.invoke('page_eval', {
    tabId: id, expression: '(' + inspect + ')', args: [selector, account],
  });
  if (result !== true) throw new Error('Check the account, editor and empty media slot before uploading.');
  let upload;
  try {
    upload = await app.invoke('page_upload', {
      tabId: id, selector, files: [{ filePath }], observe: { network: false },
    });
  } catch {
    throw new Error('Upload not confirmed. Inspect the editor before retrying.');
  }
  if (upload?.action?.success !== true) throw new Error('Check the editor. Upload was not confirmed.');
  return { tabId: id, status: 'file-selected', published: false };
}

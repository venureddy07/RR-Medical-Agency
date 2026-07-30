export const formatDate = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
};

export const formatDateOnly = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium'
  }).format(date);
};

export const formatOverdueDays = (dueDateString, invoiceStatus) => {
  if (!dueDateString) return '';
  if (invoiceStatus === 'Paid') return 'Settled';
  
  const dueDate = new Date(dueDateString);
  dueDate.setHours(0,0,0,0);
  
  const today = new Date();
  today.setHours(0,0,0,0);
  
  const diffTime = dueDate.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    return `Overdue by ${Math.abs(diffDays)} Day${Math.abs(diffDays) === 1 ? '' : 's'}`;
  } else if (diffDays === 0) {
    return 'Due Today';
  } else {
    return `Due in ${diffDays} Day${diffDays === 1 ? '' : 's'}`;
  }
};

export default formatDate;
